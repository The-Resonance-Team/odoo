import { Injectable } from '@nestjs/common';
import {
  computeProductVariantCount,
  computeProductVariantId,
  computeVolume,
  computeWeight,
  getAvailableUoms,
  getMainUom,
  hasMultipleUoms,
} from '@odoo/addon-product';
import { PrismaService } from '@odoo/pkg-db';

import { assertId, assertOptionalId, pageBounds } from '../common/read-input';
import { resolveTranslatedText } from '../common/translated-text';

import type { VariantValue } from '@odoo/addon-product';
import type {
  ProductReadOptions,
  ProductTemplateListInput,
  ProductTemplatePage,
  ProductTemplateReadInput,
  ProductTemplateReadResult,
} from './product-read.types';

const PRODUCT_TEMPLATE_SELECT = {
  id: true,
  name: true,
  defaultCode: true,
  type: true,
  companyId: true,
  active: true,
  listPrice: true,
  currencyId: true,
  categId: true,
  uomId: true,
  units: { select: { unitId: true } },
  variants: {
    select: { id: true, active: true, volume: true, weight: true },
    orderBy: { id: 'asc' },
  },
} as const;

interface DecimalLike {
  toString(): string;
}

interface VariantRow {
  readonly id: bigint;
  readonly active: boolean | null;
  readonly volume: DecimalLike | null;
  readonly weight: DecimalLike | null;
}

interface ProductTemplateRow {
  readonly id: bigint;
  readonly name: unknown;
  readonly defaultCode: string | null;
  readonly type: string;
  readonly companyId: bigint | null;
  readonly active: boolean | null;
  readonly listPrice: DecimalLike | null;
  readonly currencyId: bigint | null;
  readonly categId: bigint | null;
  readonly uomId: bigint;
  readonly units: readonly { readonly unitId: bigint }[];
  readonly variants: readonly VariantRow[];
}

/** Company record rule, simplified to exact company or shared (company_id NULL). */
function companyScope(companyId: bigint | undefined): {
  OR?: Array<{ companyId: bigint } | { companyId: null }>;
} {
  return companyId === undefined ? {} : { OR: [{ companyId }, { companyId: null }] };
}

/** Odoo float column NULL reads as 0.0; a JS number is the field's float domain. */
function variantValue(variant: VariantRow, field: 'volume' | 'weight'): VariantValue<number> {
  const value = variant[field];
  return { id: variant.id, value: value === null ? 0 : Number(value) };
}

/**
 * Read-only product template master data (product.template) through Prisma,
 * normalized with the pure addon-product ports: volume/weight from variants,
 * UoM selection and default-variant/count computes. No write, no route, no
 * authorization of its own. Price engineering, attribute variants, packaging
 * records and tax relations are out of scope.
 */
@Injectable()
export class ProductReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getProductTemplate(
    input: ProductTemplateReadInput,
  ): Promise<ProductTemplateReadResult | null> {
    const id = assertId(input.id, 'id');
    const companyId = assertOptionalId(input.companyId, 'companyId');
    const row = await this.prisma.client.productTemplate.findFirst({
      where: { id, ...companyScope(companyId) },
      select: PRODUCT_TEMPLATE_SELECT,
    });
    return row === null ? null : this.toResult(row, input);
  }

  async listProductTemplates(input: ProductTemplateListInput = {}): Promise<ProductTemplatePage> {
    const companyId = assertOptionalId(input.companyId, 'companyId');
    const { limit, offset } = pageBounds(input.limit, input.offset);
    const where = {
      ...companyScope(companyId),
      ...(input.activeOnly === false ? {} : { active: true }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.client.productTemplate.findMany({
        where,
        select: PRODUCT_TEMPLATE_SELECT,
        orderBy: { id: 'asc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.productTemplate.count({ where }),
    ]);
    return { items: rows.map((row) => this.toResult(row, input)), total, limit, offset };
  }

  private toResult(
    row: ProductTemplateRow,
    options: ProductReadOptions,
  ): ProductTemplateReadResult {
    // product_variant_ids runs under active_test in Odoo; archived rows are
    // only read by the addon retry when no active variant exists.
    const active = row.variants.filter((variant) => variant.active === true);
    const archived = row.variants.filter((variant) => variant.active !== true);
    const variantIds = active.map((variant) => variant.id);
    const uomIds = row.units.map((unit) => unit.unitId);
    const multiUomEnabled = options.multiUomEnabled ?? false;
    const uomFields = { uomId: row.uomId, uomIds };
    return {
      id: row.id,
      name: resolveTranslatedText(row.name, options.language),
      defaultCode: row.defaultCode,
      type: row.type,
      companyId: row.companyId,
      active: row.active,
      listPrice: row.listPrice === null ? null : row.listPrice.toString(),
      currencyId: row.currencyId,
      categoryId: row.categId,
      mainUomId: getMainUom(uomFields),
      availableUomIds: getAvailableUoms(uomFields, multiUomEnabled),
      hasMultipleUoms: hasMultipleUoms({ ...uomFields, type: row.type }, multiUomEnabled),
      variantCount: computeProductVariantCount(variantIds),
      defaultVariantId: computeProductVariantId(variantIds),
      volume: computeVolume({
        variants: active.map((variant) => variantValue(variant, 'volume')),
        archivedVariants: archived.map((variant) => variantValue(variant, 'volume')),
      }),
      weight: computeWeight({
        variants: active.map((variant) => variantValue(variant, 'weight')),
        archivedVariants: archived.map((variant) => variantValue(variant, 'weight')),
      }),
    };
  }
}
