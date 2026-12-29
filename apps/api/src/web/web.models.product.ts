import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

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
 * product.product (product_product.py), served from ProductVariant joined to its
 * ProductTemplate. Name/type/uom/category/company are delegated from the
 * template; display_name is the simplified "[default_code] name" form (variant
 * attribute values and supplier-specific names are not projected).
 */
export const productModel: ModelDescriptor = {
  model: 'product.product',
  order: 'default_code, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name' },
    display_name: { type: 'char', string: 'Display Name' },
    default_code: { type: 'char', string: 'Internal Reference' },
    barcode: { type: 'char', string: 'Barcode' },
    active: { type: 'boolean', string: 'Active' },
    product_tmpl_id: { type: 'many2one', string: 'Product Template', relation: 'product.template' },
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
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.productVariant.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        defaultCode: true,
        barcode: true,
        active: true,
        listPrice: true,
        template: {
          select: {
            id: true,
            name: true,
            type: true,
            listPrice: true,
            defaultCode: true,
            category: { select: { id: true, name: true } },
            uom: { select: { id: true, name: true } },
            company: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ defaultCode: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const templateName = resolveTranslatedText(row.template.name) ?? '';
        const code = row.defaultCode ?? row.template.defaultCode ?? false;
        const displayName =
          typeof code === 'string' && code !== '' ? `[${code}] ${templateName}` : templateName;
        const variantListPrice = decimalValue(row.listPrice);
        const listPrice =
          variantListPrice !== false ? variantListPrice : decimalValue(row.template.listPrice);
        const record: OrmRecord = {
          id: Number(row.id),
          name: templateName,
          display_name: displayName,
          default_code: code,
          barcode: row.barcode ?? false,
          active: row.active ?? true,
          product_tmpl_id: [Number(row.template.id), templateName],
          list_price: listPrice,
          type: row.template.type,
          categ_id: row.template.category
            ? [
                Number(row.template.category.id),
                resolveTranslatedText(row.template.category.name) ?? '',
              ]
            : false,
          uom_id: row.template.uom
            ? [Number(row.template.uom.id), resolveTranslatedText(row.template.uom.name) ?? '']
            : false,
          company_id: row.template.company
            ? [Number(row.template.company.id), row.template.company.name]
            : false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
