// Spanish VAT regime code of a POS order.
// Sources: odoo-old/addons/l10n_es_edi_tbai_pos/models/pos_order.py:176-187,
// odoo-old/addons/l10n_es/models/account_tax.py:139-141,
// odoo-old/addons/l10n_es/models/res_company.py:32-39,
// odoo-old/addons/l10n_es_edi_tbai/models/res_company.py:96-102.

/**
 * `_l10n_es_regime_code_aeat` (l10n_es account_tax.py:139-141): the AEAT code
 * is the part before the internal `_` suffix (`18_iva` -> `18`). An empty
 * code stays `false`.
 */
export function regimeCodeAeat(code: string | null | undefined): string | false {
  return code ? (code.split('_')[0] ?? '') : false;
}

/**
 * `res.company._l10n_es_special_vat_regime_codes` (l10n_es res_company.py:32-39):
 * the special regime selection mapped to its VAT regime code.
 */
export const SPECIAL_VAT_REGIME_CODES: Readonly<Record<string, string>> = {
  cash_basis: '07',
  equivalence_surcharge: '18_iva',
  reagyp: '19_iva',
  simplified: '20',
};

/**
 * `_l10n_es_special_vat_regime_codes` with the TicketBAI override
 * (l10n_es res_company.py:32-39, tbai res_company.py:96-102): an enabled
 * TicketBAI company maps equivalence surcharge to `51` and simplified to
 * `52`.
 */
export function specialVatRegimeCodes(isTbaiEnabled: boolean): Record<string, string> {
  const codes: Record<string, string> = { ...SPECIAL_VAT_REGIME_CODES };
  if (isTbaiEnabled) {
    codes.equivalence_surcharge = '51';
    codes.simplified = '52';
  }
  return codes;
}

/**
 * `_l10n_es_tbai_get_regime_code` (pos_order.py:176-187): a POS order has no
 * regime code of its own, so the first tax with one (in flattened hierarchy
 * order) wins; without any, the company's special regime code is used,
 * defaulting to `01`. The tax hierarchy flattening is `account.tax` base
 * behavior: the caller passes the flattened codes in order.
 */
export function posRegimeCode(input: {
  readonly taxRegimeCodes: readonly (string | null | undefined)[];
  readonly isTbaiEnabled: boolean;
  readonly companySpecialRegime: string | null | undefined;
}): string | false {
  for (const code of input.taxRegimeCodes) {
    if (code) return regimeCodeAeat(code);
  }
  const codes = specialVatRegimeCodes(input.isTbaiEnabled);
  const specialCode = codes[input.companySpecialRegime ?? ''] ?? '01';
  return regimeCodeAeat(specialCode);
}
