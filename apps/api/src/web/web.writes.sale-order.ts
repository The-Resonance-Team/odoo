import { BadRequestException } from '@nestjs/common';

import { assertSaleOrderUnlinkable } from './web.writes.order-unlink';
import { guardSaleLineCommand } from './web.writes.sale-order.lines';
import { resolveSaleLineLinks } from './web.writes.sale-order.locks';
import { syncSaleOrderTotals } from './web.writes.sale-order.totals';

import type { FieldMap } from './web.fields';
import type { ModelWrites } from './web.writes';
import type { RelationTargetWrites } from './web.writes.relations';

/** Odoo sale.order field metadata (sale/models/sale_order.py), plus order_line. */
export const saleOrderFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Order Reference', required: true },
  display_name: { type: 'char', string: 'Display Name' },
  state: {
    type: 'selection',
    string: 'Status',
    selection: [
      ['draft', 'Quotation'],
      ['sent', 'Quotation Sent'],
      ['sale', 'Sales Order'],
      ['cancel', 'Cancelled'],
    ],
  },
  date_order: { type: 'datetime', string: 'Order Date', required: true },
  commitment_date: { type: 'datetime', string: 'Promised Delivery' },
  validity_date: { type: 'date', string: 'Expiration' },
  create_date: { type: 'datetime', string: 'Creation Date', readonly: true },
  client_order_ref: { type: 'char', string: 'Customer Reference' },
  origin: { type: 'char', string: 'Source Document' },
  reference: { type: 'char', string: 'Payment Ref.' },
  note: { type: 'html', string: 'Terms and conditions' },
  partner_id: { type: 'many2one', string: 'Customer', relation: 'res.partner', required: true },
  partner_invoice_id: {
    type: 'many2one',
    string: 'Invoice Address',
    relation: 'res.partner',
    required: true,
  },
  partner_shipping_id: {
    type: 'many2one',
    string: 'Delivery Address',
    relation: 'res.partner',
    required: true,
  },
  company_id: { type: 'many2one', string: 'Company', relation: 'res.company', required: true },
  currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency' },
  currency_rate: { type: 'float', string: 'Currency Rate' },
  pricelist_id: { type: 'many2one', string: 'Pricelist', relation: 'product.pricelist' },
  user_id: { type: 'many2one', string: 'Salesperson', relation: 'res.users' },
  team_id: { type: 'many2one', string: 'Sales Team', relation: 'crm.team' },
  payment_term_id: {
    type: 'many2one',
    string: 'Payment Terms',
    relation: 'account.payment.term',
  },
  fiscal_position_id: {
    type: 'many2one',
    string: 'Fiscal Position',
    relation: 'account.fiscal.position',
  },
  incoterm: { type: 'many2one', string: 'Incoterm', relation: 'account.incoterms' },
  incoterm_location: { type: 'char', string: 'Incoterm Location' },
  has_overages: { type: 'boolean', string: 'Has Overages', readonly: true },
  invoice_overages: { type: 'boolean', string: 'Invoice Overages', readonly: true },
  invoice_count: { type: 'integer', string: 'Invoice Count', readonly: true, store: false },
  invoice_ids: {
    type: 'many2many',
    string: 'Invoices',
    relation: 'account.move',
    readonly: true,
    store: false,
  },
  invoicing_closed: { type: 'boolean', string: 'Manually Closed For Invoicing', readonly: true },
  invoice_status: {
    type: 'selection',
    string: 'Invoice Status',
    selection: [
      ['upselling', 'Upselling Opportunity'],
      ['invoiced', 'Fully Invoiced'],
      ['to invoice', 'To Invoice'],
      ['no', 'Nothing to Invoice'],
    ],
  },
  amount_untaxed: { type: 'monetary', string: 'Untaxed Amount' },
  amount_tax: { type: 'monetary', string: 'Taxes' },
  amount_total: { type: 'monetary', string: 'Total' },
  locked: { type: 'boolean', string: 'Locked' },
  require_signature: { type: 'boolean', string: 'Online signature' },
  signed_by: { type: 'char', string: 'Signed By' },
  signed_on: { type: 'datetime', string: 'Signed On' },
  order_line: { type: 'one2many', string: 'Order Lines', relation: 'sale.order.line' },
};

/** Minimal sale.order.line field metadata, shared by its read descriptor and line commands. */
export const saleOrderLineFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  invoice_lines: {
    type: 'many2many',
    relation: 'account.move.line',
    string: 'Invoice Lines',
    readonly: true,
    store: true,
  },
  order_id: { type: 'many2one', string: 'Order Reference', relation: 'sale.order' },
  product_id: { type: 'many2one', string: 'Product', relation: 'product.product' },
  product_updatable: { type: 'boolean', string: 'Can Edit Product', readonly: true },
  is_downpayment: { type: 'boolean', string: 'Is a down payment', readonly: true },
  qty_delivered: { type: 'float', string: 'Delivery Quantity', readonly: true },
  qty_delivered_percent: { type: 'float', string: 'Delivered (%)', readonly: true },
  qty_overage: { type: 'float', string: 'Qty Overage', readonly: true },
  qty_delivered_method: {
    type: 'selection',
    string: 'Method to update delivered qty',
    readonly: true,
    selection: [
      ['manual', 'Manual'],
      ['analytic', 'Analytic From Expenses'],
      ['stock_move', 'Stock Moves'],
      ['milestones', 'Milestones'],
      ['timesheet', 'Timesheets'],
    ],
  },
  invoice_policy: {
    type: 'selection',
    string: 'Invoicing Policy',
    readonly: true,
    selection: [
      ['order', 'Ordered quantities'],
      ['delivery', 'Delivered quantities'],
    ],
  },
  qty_to_invoice: { type: 'float', string: 'Quantity To Invoice', readonly: true },
  invoice_status: { ...saleOrderFields.invoice_status!, readonly: true },
  qty_invoiced: { type: 'float', string: 'Invoiced Quantity', readonly: true },
  untaxed_amount_invoiced: {
    type: 'monetary',
    string: 'Untaxed Invoiced Amount',
    readonly: true,
    store: true,
  },
  untaxed_amount_to_invoice: {
    type: 'monetary',
    string: 'Untaxed Amount To Invoice',
    readonly: true,
    store: true,
  },
  product_uom_readonly: { type: 'boolean', string: 'Product Uom Readonly', readonly: true },
  name: { type: 'char', string: 'Description' },
  product_uom_qty: { type: 'float', string: 'Quantity' },
  price_unit: { type: 'monetary', string: 'Unit Price' },
  discount: { type: 'float', string: 'Discount (%)' },
  price_subtotal: { type: 'monetary', string: 'Untaxed Amount' },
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

const saleOrderLineColumns = {
  name: 'name',
  product_uom_qty: 'productUomQty',
  price_unit: 'priceUnit',
  discount: 'discount',
  sequence: 'sequence',
  display_type: 'displayType',
};

const saleOrderLineMany2one = {
  order_id: 'orderId',
  product_id: 'productId',
};

/** Prisma NOT NULL defaults on SaleOrderLine, following Odoo's field defaults. */
const saleOrderLineDefaults = {
  customerLead: 0,
  priceUnit: 0,
  productUomQty: 1,
  discount: 0,
  sequence: 10,
};

/**
 * sale.order.line as the comodel of sale.order.order_line.
 * Odoo 20: sale_order.py:339, order_line = fields.One2many('sale.order.line',
 * 'order_id', ..., copy=True, bypass_search_access=True); sale_order_line.py:42,
 * order_id = fields.Many2one('sale.order', required=True, ondelete='cascade').
 * The computed price_subtotal/price_total are read-only in commands and are
 * recomputed from the line values after the command list.
 */
const saleOrderLineTarget: RelationTargetWrites = {
  prismaModel: 'saleOrderLine',
  fields: saleOrderLineFields,
  columns: saleOrderLineColumns,
  many2one: saleOrderLineMany2one,
  defaults: saleOrderLineDefaults,
  nullableColumns: ['displayType'],
};

/** Non-nullable sale.order fields must not be cleared by an explicit write. */
const requiredWritable = new Set([
  'name',
  'date_order',
  'partner_id',
  'partner_invoice_id',
  'partner_shipping_id',
  'company_id',
]);

function validateSaleOrderValues(values: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(values)) {
    if (requiredWritable.has(name) && (value === false || value === null || value === undefined)) {
      throw new BadRequestException(`sale.order.${name} is required`);
    }
  }
}

/** sale.order (sale_order.py) writes: header columns, order_line commands and stored totals. */
export const saleOrderWrites: ModelWrites = {
  prismaModel: 'saleOrder',
  columns: {
    name: 'name',
    date_order: 'dateOrder',
    commitment_date: 'commitmentDate',
    validity_date: 'validityDate',
    client_order_ref: 'clientOrderRef',
    origin: 'origin',
    reference: 'reference',
    note: 'note',
    locked: 'locked',
    require_signature: 'requireSignature',
    signed_by: 'signedBy',
    signed_on: 'signedOn',
    incoterm_location: 'incotermLocation',
  },
  many2one: {
    partner_id: 'partnerId',
    partner_invoice_id: 'partnerInvoiceId',
    partner_shipping_id: 'partnerShippingId',
    company_id: 'companyId',
    pricelist_id: 'pricelistId',
    user_id: 'userId',
    team_id: 'teamId',
    payment_term_id: 'paymentTermId',
    fiscal_position_id: 'fiscalPositionId',
    incoterm: 'incoterm',
  },
  // Odoo's defaults for state (sale_order.py:88) and document_tax_mode
  // (sale_order.py:181): the latter is NOT NULL in the SaleOrder table.
  defaults: { state: 'draft', documentTaxMode: 'tax_excluded' },
  validateValues: validateSaleOrderValues,
  beforeUnlink: assertSaleOrderUnlinkable,
  one2many: {
    order_line: {
      comodel: 'saleOrderLine',
      inverseColumn: 'orderId',
      target: saleOrderLineTarget,
      onDeleteCascade: true,
      guardCommand: guardSaleLineCommand,
      resolveLinkIds: resolveSaleLineLinks,
      afterCommands: syncSaleOrderTotals,
    },
  },
  afterCreate: (tx, id) => syncSaleOrderTotals(tx, [id]),
  afterWrite: syncSaleOrderTotals,
};
