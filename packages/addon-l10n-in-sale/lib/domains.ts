// The domain of the l10n_in_reseller_partner_id field,
// l10n_in_sale/models/sale_order.py:10-11, as plain data.

/** One Odoo domain leaf: [field, operator, value]. */
export type OdooDomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain: leaves and the prefix operators '&', '|', '!'. */
export type OdooDomain = readonly (string | OdooDomainLeaf)[];

/**
 * The reseller partner domain (sale_order.py:10-11): partners with a VAT, of
 * the order company or sharing no company. The field's storage and the view
 * attributes are not ported.
 */
export function resellerPartnerDomain(companyId: number): OdooDomain {
  return [['has_vat', '=', true], '|', ['company_id', '=', false], ['company_id', '=', companyId]];
}
