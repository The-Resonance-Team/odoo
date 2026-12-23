// Pure port of the Argentine company check shared by the POS patches.
//
// Source: odoo-old/addons/l10n_ar_pos/static/src/app/models/pos_order.js:5-7
// and static/src/app/services/pos_store.js:14-16 (Odoo 20 @ 67611077d3ee).
// The recordset and its relational fields stay in the caller: this function
// decides the boolean both methods return.

/**
 * `PosOrder.isArgentineanCompany` (pos_order.js:5-7) and
 * `PosStore.isArgentineanCompany` (pos_store.js:14-16):
 * `this.company.country_id?.code == "AR"`. Optional chaining makes an unset
 * country falsy, and strict equality with a string matches JS `==` here.
 */
export function isArgentineanCompany(countryCode: string | null | undefined): boolean {
  return countryCode === 'AR';
}
