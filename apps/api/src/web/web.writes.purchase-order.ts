import { BadRequestException } from '@nestjs/common';

import { assertPurchaseOrderUnlinkable } from './web.writes.order-unlink';
import { guardPurchaseLineCommand } from './web.writes.purchase-order.lines';
import { syncPurchaseOrderTotals } from './web.writes.purchase-order.totals';

import type { FieldMap } from './web.fields';
import type { ModelWrites } from './web.writes';
import type { RelationTargetWrites } from './web.writes.relations';

/** Odoo purchase.order field metadata (purchase/models/purchase_order.py), plus order_line. */
export const purchaseOrderFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Order Reference', required: true },
  display_name: { type: 'char', string: 'Display Name' },
  state: {
    type: 'selection',
    string: 'Status',
    selection: [
      ['draft', 'RFQ'],
      ['sent', 'RFQ Sent'],
      ['to approve', 'To Approve'],
      ['purchase', 'Purchase Order'],
      ['cancel', 'Cancelled'],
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
  partner_id: { type: 'many2one', string: 'Vendor', relation: 'res.partner', required: true },
  partner_ref: { type: 'char', string: 'Vendor Reference' },
  company_id: { type: 'many2one', string: 'Company', relation: 'res.company', required: true },
  currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency', required: true },
  user_id: { type: 'many2one', string: 'Buyer', relation: 'res.users' },
  date_order: { type: 'datetime', string: 'Order Deadline', required: true },
  date_approve: { type: 'datetime', string: 'Order Date' },
  date_planned: { type: 'datetime', string: 'Expected Arrival' },
  origin: { type: 'char', string: 'Source' },
  note: { type: 'html', string: 'Terms and Conditions' },
  amount_untaxed: { type: 'monetary', string: 'Untaxed Amount' },
  amount_tax: { type: 'monetary', string: 'Taxes' },
  amount_total: { type: 'monetary', string: 'Total' },
  invoice_status: {
    type: 'selection',
    string: 'Billing Status',
    selection: [
      ['no', 'Nothing to Bill'],
      ['to invoice', 'Waiting Bills'],
      ['invoiced', 'Fully Billed'],
    ],
  },
  locked: { type: 'boolean', string: 'Locked' },
  order_line: { type: 'one2many', string: 'Order Lines', relation: 'purchase.order.line' },
};

/** Minimal purchase.order.line field metadata, shared by its read descriptor and line commands. */
export const purchaseOrderLineFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  order_id: { type: 'many2one', string: 'Order Reference', relation: 'purchase.order' },
  product_id: { type: 'many2one', string: 'Product', relation: 'product.product' },
  name: { type: 'text', string: 'Description' },
  product_qty: { type: 'float', string: 'Quantity', required: true },
  price_unit: { type: 'monetary', string: 'Unit Price', required: true },
  discount: { type: 'float', string: 'Discount (%)' },
  price_subtotal: { type: 'monetary', string: 'Subtotal' },
  price_total: { type: 'monetary', string: 'Total' },
  sequence: { type: 'integer', string: 'Sequence' },
  display_type: {
    type: 'selection',
    string: 'Display Type',
    selection: [
      ['line_section', 'Section'],
      ['line_subsection', 'Subsection'],
      ['line_note', 'Note'],
    ],
  },
};

const purchaseOrderLineColumns = {
  name: 'name',
  product_qty: 'productQty',
  price_unit: 'priceUnit',
  discount: 'discount',
  sequence: 'sequence',
  display_type: 'displayType',
};

const purchaseOrderLineMany2one = {
  order_id: 'orderId',
  product_id: 'productId',
};

/** Prisma NOT NULL defaults on PurchaseOrderLine, following Odoo's field defaults. */
const purchaseOrderLineDefaults = {
  priceUnit: 0,
  productQty: 0,
  discount: 0,
  sequence: 10,
};

/**
 * purchase.order.line as the comodel of purchase.order.order_line.
 * Odoo 20: purchase_order.py:121, order_line = fields.One2many(
 * 'purchase.order.line', 'order_id', string='Order Lines', copy=True) and
 * purchase_order_line.py:66, order_id = fields.Many2one('purchase.order',
 * required=True, ondelete='cascade'). The computed price_subtotal/price_total
 * are read-only in commands and are recomputed after the command list.
 */
const purchaseOrderLineTarget: RelationTargetWrites = {
  prismaModel: 'purchaseOrderLine',
  fields: purchaseOrderLineFields,
  columns: purchaseOrderLineColumns,
  many2one: purchaseOrderLineMany2one,
  defaults: purchaseOrderLineDefaults,
  nullableColumns: ['displayType'],
};

/** Non-nullable purchase.order fields must not be cleared by an explicit write. */
const requiredWritable = new Set(['name', 'date_order', 'partner_id', 'company_id', 'currency_id']);

function validatePurchaseOrderValues(values: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(values)) {
    if (requiredWritable.has(name) && (value === false || value === null || value === undefined)) {
      throw new BadRequestException(`purchase.order.${name} is required`);
    }
  }
}

/** purchase.order (purchase_order.py) writes: header columns, order_line commands and stored totals. */
export const purchaseOrderWrites: ModelWrites = {
  prismaModel: 'purchaseOrder',
  columns: {
    name: 'name',
    priority: 'priority',
    partner_ref: 'partnerRef',
    date_order: 'dateOrder',
    date_planned: 'datePlanned',
    origin: 'origin',
    note: 'note',
    locked: 'locked',
  },
  many2one: {
    partner_id: 'partnerId',
    company_id: 'companyId',
    currency_id: 'currencyId',
    user_id: 'userId',
  },
  // Odoo's defaults for priority (purchase_order.py:82), state (:114),
  // invoice_status (:135) and locked (:118); document_tax_mode is NOT NULL in
  // the PurchaseOrder table and has no company tax-mode column to derive from.
  defaults: {
    priority: '0',
    state: 'draft',
    invoiceStatus: 'no',
    locked: false,
    documentTaxMode: 'tax_excluded',
  },
  validateValues: validatePurchaseOrderValues,
  beforeUnlink: assertPurchaseOrderUnlinkable,
  one2many: {
    order_line: {
      comodel: 'purchaseOrderLine',
      inverseColumn: 'orderId',
      target: purchaseOrderLineTarget,
      onDeleteCascade: true,
      guardCommand: guardPurchaseLineCommand,
      afterCommands: syncPurchaseOrderTotals,
    },
  },
  afterCreate: (tx, id) => syncPurchaseOrderTotals(tx, [id]),
  afterWrite: syncPurchaseOrderTotals,
};
