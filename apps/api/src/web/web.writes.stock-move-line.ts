import { BadRequestException } from '@nestjs/common';

import type { FieldMap } from './web.fields';
import type { WriteClient } from './web.writes';
import type { RelationTargetWrites } from './web.writes.relations';

/** Minimal stock.move.line field metadata, shared by its read descriptor and line commands. */
export const stockMoveLineFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  picking_id: { type: 'many2one', string: 'Transfer', relation: 'stock.picking' },
  move_id: { type: 'many2one', string: 'Stock Operation', relation: 'stock.move' },
  company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
  product_id: { type: 'many2one', string: 'Product', relation: 'product.product' },
  uom_id: { type: 'many2one', string: 'Unit', relation: 'uom.uom' },
  location_id: { type: 'many2one', string: 'From', relation: 'stock.location' },
  location_dest_id: { type: 'many2one', string: 'To', relation: 'stock.location' },
  package_id: { type: 'many2one', string: 'Source Package', relation: 'stock.package' },
  result_package_id: { type: 'many2one', string: 'Destination Package', relation: 'stock.package' },
  lot_id: { type: 'many2one', string: 'Lot/Serial Number', relation: 'stock.lot' },
  owner_id: { type: 'many2one', string: 'From Owner', relation: 'res.partner' },
  quantity: { type: 'float', string: 'Quantity' },
  quantity_product_uom: { type: 'float', string: 'Quantity in Product UoM' },
  picked: { type: 'boolean', string: 'Picked' },
  is_entire_pack: { type: 'boolean', string: 'Is added through entire package' },
  lot_name: { type: 'char', string: 'Lot/Serial Number Name' },
  date: { type: 'datetime', string: 'Date' },
  state: {
    type: 'selection',
    string: 'Status',
    selection: [
      ['draft', 'Draft'],
      ['waiting', 'Waiting Another Operation'],
      ['confirmed', 'Waiting'],
      ['assigned', 'Ready'],
      ['done', 'Done'],
      ['cancel', 'Cancelled'],
    ],
  },
};

const stockMoveLineColumns = {
  quantity: 'quantity',
  quantity_product_uom: 'quantityProductUom',
  picked: 'picked',
  is_entire_pack: 'isEntirePack',
  lot_name: 'lotName',
  date: 'date',
};

const stockMoveLineMany2one = {
  picking_id: 'pickingId',
  move_id: 'moveId',
  company_id: 'companyId',
  product_id: 'productId',
  uom_id: 'uomId',
  location_id: 'locationId',
  location_dest_id: 'locationDestId',
  package_id: 'packageId',
  result_package_id: 'resultPackageId',
  lot_id: 'lotId',
  owner_id: 'ownerId',
};

/** Prisma NOT NULL columns on StockMoveLine that command values may not clear. */
const stockMoveLineRequiredColumns = [
  'companyId',
  'uomId',
  'locationId',
  'locationDestId',
] as const;

interface PickingHeaderRow {
  readonly companyId: bigint | null;
  readonly locationId: bigint;
  readonly locationDestId: bigint;
}

interface PickingDelegate {
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: Record<string, true>;
  }): Promise<PickingHeaderRow | null>;
}

interface UomReferenceRow {
  readonly recordId: bigint | null;
}

interface ProductUomRow {
  readonly template: { readonly uomId: bigint } | null;
}

function delegateOf<T>(tx: WriteClient, name: string): T {
  const delegate = tx[name];
  if (delegate === undefined || delegate === null) {
    throw new Error(`Prisma delegate ${name} is missing`);
  }
  return delegate as T;
}

/** Odoo's _compute_uom_id (stock_move_line.py:105-112): move UoM else product UoM. */
async function resolveLineUomId(tx: WriteClient, productId: unknown): Promise<bigint> {
  const id = typeof productId === 'bigint' ? productId : null;
  if (id !== null && id > 0n) {
    const product = await delegateOf<{
      findUnique(args: {
        readonly where: { readonly id: bigint };
        readonly select: Record<string, unknown>;
      }): Promise<ProductUomRow | null>;
    }>(tx, 'productVariant').findUnique({
      where: { id },
      select: { template: { select: { uomId: true } } },
    });
    if (product?.template?.uomId !== null && product?.template?.uomId !== undefined) {
      return product.template.uomId;
    }
  }
  const ref = await delegateOf<{
    findUnique(args: {
      readonly where: { readonly module_name: { readonly module: string; readonly name: string } };
      readonly select: { readonly recordId: true };
    }): Promise<UomReferenceRow | null>;
  }>(tx, 'externalIdentifier').findUnique({
    where: { module_name: { module: 'uom', name: 'product_uom_unit' } },
    select: { recordId: true },
  });
  if (ref?.recordId === null || ref?.recordId === undefined) {
    throw new BadRequestException(
      'stock.move.line.uom_id is required: no product UoM or uom.product_uom_unit reference in this database',
    );
  }
  return ref.recordId;
}

/**
 * Fills StockMoveLine NOT NULL columns on CREATE(0) from the parent picking
 * (stock_move_line.py:349-356, 136-147) and the product's UoM; a missing
 * reference is a 400 rather than an invented id.
 */
export async function stockMoveLineCreateDefaults(
  tx: WriteClient,
  parentId: bigint,
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const picking = await delegateOf<PickingDelegate>(tx, 'stockPicking').findUnique({
    where: { id: parentId },
    select: { companyId: true, locationId: true, locationDestId: true },
  });
  if (picking === null) {
    throw new BadRequestException(`stock.picking ${parentId} not found`);
  }
  const derived: Record<string, unknown> = {};
  if (!Object.hasOwn(values, 'companyId')) {
    if (picking.companyId === null) {
      throw new BadRequestException(
        'stock.move.line.company_id is required: the parent picking has no company',
      );
    }
    derived.companyId = picking.companyId;
  }
  if (!Object.hasOwn(values, 'locationId')) derived.locationId = picking.locationId;
  if (!Object.hasOwn(values, 'locationDestId')) derived.locationDestId = picking.locationDestId;
  if (!Object.hasOwn(values, 'uomId')) derived.uomId = await resolveLineUomId(tx, values.productId);
  return derived;
}

/** stock.move.line as the comodel of stock.picking.move_line_ids. */
export const stockMoveLineTarget: RelationTargetWrites = {
  prismaModel: 'stockMoveLine',
  fields: stockMoveLineFields,
  columns: stockMoveLineColumns,
  many2one: stockMoveLineMany2one,
  requiredColumns: stockMoveLineRequiredColumns,
};
