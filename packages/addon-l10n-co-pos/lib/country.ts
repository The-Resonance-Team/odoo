// Pure port of the Colombian country predicate read by the Colombia POS
// frontend patches and the receipt generator.
//
// Source: odoo-old/addons/l10n_co_pos/static/src/app/models/pos_order.js,
// static/src/app/services/pos.js and receipt/pos_order_receipt.py (Odoo 20 @
// 67611077d3ee). The company recordset, the country many2one and the POS
// store stay in the caller: this function decides the boolean they read.

/**
 * `PosOrder.is_colombian_country` (models/pos_order.js:5-7),
 * `PosStore.is_colombian_country` (services/pos.js:5-7) and the receipt
 * condition `self.company_id.country_id.code == 'CO'`
 * (receipt/pos_order_receipt.py:11): the company country is Colombia exactly
 * when its code is 'CO'. Odoo compares case-sensitively. The JS uses optional
 * chaining on `country_id`, so an unset country is false, and in Python the
 * empty recordset's `.code` is false too. A null or undefined code is not
 * Colombia.
 */
export function isColombianCountry(countryCode: string | null | undefined): boolean {
  return countryCode === 'CO';
}
