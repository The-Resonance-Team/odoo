// Picking-type decisions shared by the DIN 5008 stock templates.
//
// Source: odoo-old/addons/stock/models/stock_picking_type.py:73-76 and
// :692-699, and odoo-old/addons/stock/models/stock_picking.py:770-774
// (Odoo 20).

/**
 * `_get_code_report_name` (stock_picking_type.py:692-699): the report title of
 * an operation type. Odoo uses `code_names.get(self.code)`, so a code outside
 * the three stock ones (a `selection_add` module such as MRP) is None and QWeb
 * renders nothing.
 */
export function pickingTypeReportName(code: string | null | undefined): string | null {
  switch (code) {
    case 'outgoing':
      return 'Delivery Note';
    case 'incoming':
      return 'Goods Receipt Note';
    case 'internal':
      return 'Internal Move';
    default:
      return null;
  }
}

/**
 * `_is_to_external_location` (stock_picking.py:772-774):
 * `picking_type_code == 'outgoing'`, the related `picking_type_id.code`.
 */
export function isToExternalLocation(code: string | null | undefined): boolean {
  return code === 'outgoing';
}
