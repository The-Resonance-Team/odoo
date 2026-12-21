// Odoo domains declared by l10n_in, as plain data. A leaf is the usual
// [field, operator, value] tuple; '&', '|' and '!' are prefix operators like
// Odoo's Domain.

export type OdooDomainLeaf = readonly [field: string, operator: string, value: unknown];
export type OdooDomain = readonly (string | OdooDomainLeaf)[];

/**
 * The partner domain of a PAN entity (l10n_in/models/l10n_in_pan_entity.py:25-32):
 * partners without a PAN, or without VAT, or whose VAT contains this PAN.
 */
export function panEntityPartnerDomain(panName: string): OdooDomain {
  return [
    ['l10n_in_pan_entity_id', '=', false],
    '|',
    ['has_vat', '=', false],
    ['vat', 'like', panName],
  ];
}

/**
 * The reseller partner domain (l10n_in/models/account_invoice.py:54-58):
 * only registered resellers, i.e. partners with a VAT.
 */
export function resellerPartnerDomain(): OdooDomain {
  return [['has_vat', '=', true]];
}
