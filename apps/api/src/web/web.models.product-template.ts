import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';
import { productTemplateWrites } from './web.writes.product-template';

function decimalValue(value: unknown): number | false {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  if (typeof value === 'object' && value !== null && 'toString' in value) {
    const text = (value as { toString(): string }).toString();
    const number = Number(text);
    return Number.isNaN(number) ? false : number;
  }
  return false;
}

/**
 * product.template (product_template.py), served from the ProductTemplate
 * table. Minimal read surface: identity, pricing, classification and company
 * links. display_name is the resolved template name (variant attribute
 * decoration and supplier-specific names are not projected).
 */
export const productTemplateModel: ModelDescriptor = {
  model: 'product.template',
  order: 'name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    default_code: { type: 'char', string: 'Internal Reference' },
    barcode: { type: 'char', string: 'Barcode' },
    active: { type: 'boolean', string: 'Active' },
    list_price: { type: 'float', string: 'Sales Price' },
    type: {
      type: 'selection',
      string: 'Product Type',
      selection: [
        ['consu', 'Goods'],
        ['service', 'Service'],
        ['combo', 'Combo'],
      ],
    },
    categ_id: { type: 'many2one', string: 'Product Category', relation: 'product.category' },
    uom_id: { type: 'many2one', string: 'Unit of Measure', relation: 'uom.uom' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    sale_ok: { type: 'boolean', string: 'Sales' },
    purchase_ok: { type: 'boolean', string: 'Purchase' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.productTemplate.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        defaultCode: true,
        barcode: true,
        active: true,
        listPrice: true,
        type: true,
        saleOk: true,
        purchaseOk: true,
        category: { select: { id: true, name: true } },
        uom: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
      },
      orderBy: [{ id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          default_code: row.defaultCode ?? false,
          barcode: row.barcode ?? false,
          active: row.active ?? true,
          list_price: decimalValue(row.listPrice),
          type: row.type,
          categ_id: row.category
            ? [Number(row.category.id), resolveTranslatedText(row.category.name) ?? '']
            : false,
          uom_id: row.uom ? [Number(row.uom.id), resolveTranslatedText(row.uom.name) ?? ''] : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          sale_ok: row.saleOk ?? true,
          purchase_ok: row.purchaseOk ?? true,
        };
        return [row.id, record] as const;
      }),
    );
  },
  writes: productTemplateWrites,
};
