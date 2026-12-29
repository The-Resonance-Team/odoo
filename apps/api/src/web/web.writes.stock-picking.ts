import { BadRequestException } from '@nestjs/common';

import { stockMoveLineCreateDefaults, stockMoveLineTarget } from './web.writes.stock-move-line';

import type { FieldMap } from './web.fields';
import type { ModelWrites, WriteClient } from './web.writes';

/** Odoo 20 stock.picking field metadata (stock/models/stock_picking.py), plus move_line_ids. */
export const pickingFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Reference' },
  display_name: { type: 'char', string: 'Display Name' },
  origin: { type: 'char', string: 'Source Document' },
  note: { type: 'html', string: 'Notes' },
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
  move_type: {
    type: 'selection',
    string: 'Shipping Policy',
    selection: [
      ['direct', 'As soon as possible, with back orders'],
      ['one', 'When all products are ready'],
    ],
  },
  priority: {
    type: 'selection',
    string: 'Priority',
    selection: [
      ['0', 'Normal'],
      ['1', 'Urgent'],
    ],
  },
  scheduled_date: { type: 'datetime', string: 'Scheduled Date' },
  date_deadline: { type: 'datetime', string: 'Deadline' },
  date_done: { type: 'datetime', string: 'Date of Transfer' },
  partner_id: { type: 'many2one', string: 'Contact', relation: 'res.partner' },
  company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
  user_id: { type: 'many2one', string: 'Responsible', relation: 'res.users' },
  picking_type_id: {
    type: 'many2one',
    string: 'Operation Type',
    relation: 'stock.picking.type',
    required: true,
  },
  location_id: {
    type: 'many2one',
    string: 'Source Location',
    relation: 'stock.location',
  },
  location_dest_id: {
    type: 'many2one',
    string: 'Destination Location',
    relation: 'stock.location',
  },
  backorder_id: { type: 'many2one', string: 'Back Order of', relation: 'stock.picking' },
  is_locked: { type: 'boolean', string: 'Is Locked' },
  move_line_ids: { type: 'one2many', string: 'Operations', relation: 'stock.move.line' },
};

const pickingColumns = {
  name: 'name',
  origin: 'origin',
  note: 'note',
  move_type: 'moveType',
  priority: 'priority',
  scheduled_date: 'scheduledDate',
  date_deadline: 'dateDeadline',
  date_done: 'dateDone',
  is_locked: 'isLocked',
};

const pickingMany2one = {
  partner_id: 'partnerId',
  company_id: 'companyId',
  user_id: 'userId',
  picking_type_id: 'pickingTypeId',
  location_id: 'locationId',
  location_dest_id: 'locationDestId',
  backorder_id: 'backorderId',
};

/** Odoo's stock.picking defaults: priority '0' (line 71), is_locked True (line 137). */
const pickingDefaults = { priority: '0', isLocked: true, showReturn: true };

/** NOT NULL StockPicking columns that must never be cleared by an explicit write. */
const requiredWritable = new Set([
  'picking_type_id',
  'location_id',
  'location_dest_id',
  'move_type',
]);

function validatePickingValues(values: Record<string, unknown>): void {
  for (const name of requiredWritable) {
    if (
      name in values &&
      (values[name] === false || values[name] === null || values[name] === undefined)
    ) {
      throw new BadRequestException(`stock.picking.${name} is required`);
    }
  }
}

interface PickingTypeRow {
  readonly companyId: bigint;
  readonly defaultLocationSrcId: bigint;
  readonly defaultLocationDestId: bigint;
  readonly moveType: string;
}

interface PickingTypeDelegate {
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: Record<string, true>;
  }): Promise<PickingTypeRow | null>;
}

function pickingTypeDelegate(tx: WriteClient): PickingTypeDelegate {
  const delegate = tx.stockPickingType;
  if (delegate === undefined || delegate === null) {
    throw new Error('Prisma delegate stockPickingType is missing');
  }
  return delegate as PickingTypeDelegate;
}

function idOf(value: unknown): bigint | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    Number.isSafeInteger(value[0]) &&
    value[0] > 0
  ) {
    return BigInt(value[0]);
  }
  return null;
}

/**
 * Derives the picking's required locations, shipping policy and company from
 * its operation type (stock_picking.py:113, 228-230, 525-553;
 * stock_picking_type.py:60-65, 190, 218). No id is invented when the picking
 * type row is absent: create fails with 400 and default_get returns false.
 */
export async function pickingDefaultValues(
  tx: WriteClient,
  values: Record<string, unknown>,
  mode: 'create' | 'default_get',
): Promise<Record<string, unknown>> {
  const pickingTypeId = idOf(values.picking_type_id);
  if (pickingTypeId === null) return {};
  const row = await pickingTypeDelegate(tx).findUnique({
    where: { id: pickingTypeId },
    select: {
      companyId: true,
      defaultLocationSrcId: true,
      defaultLocationDestId: true,
      moveType: true,
    },
  });
  if (row === null) {
    if (mode === 'create') {
      throw new BadRequestException(
        `stock.picking.picking_type_id: operation type ${pickingTypeId} is not present in this database`,
      );
    }
    return {};
  }
  const derived: Record<string, unknown> = {};
  if (values.location_id === undefined) derived.locationId = row.defaultLocationSrcId;
  if (values.location_dest_id === undefined) derived.locationDestId = row.defaultLocationDestId;
  if (values.move_type === undefined) derived.moveType = row.moveType;
  if (values.company_id === undefined) derived.companyId = row.companyId;
  return derived;
}

/**
 * stock.picking (stock/models/stock_picking.py) writes: header columns and the
 * move_line_ids one2many relation over StockMoveLine.pickingId (nullable).
 * Odoo 20: stock_picking.py:121, move_line_ids = fields.One2many(
 * 'stock.move.line', 'picking_id', 'Operations'); the older
 * move_ids_without_package / move_line_ids_without_package names are absent.
 */
export const pickingWrites: ModelWrites = {
  prismaModel: 'stockPicking',
  columns: pickingColumns,
  many2one: pickingMany2one,
  defaults: pickingDefaults,
  defaultValues: pickingDefaultValues,
  validateValues: validatePickingValues,
  one2many: {
    move_line_ids: {
      comodel: 'stockMoveLine',
      inverseColumn: 'pickingId',
      target: stockMoveLineTarget,
      createDefaults: stockMoveLineCreateDefaults,
    },
  },
};
