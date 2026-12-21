/**
 * Spanish VAT regime codes and tax classifications, ported from Odoo 20's
 * l10n_es account.tax and res.company extensions. The selections and computes
 * stay in the database layer; this module holds the catalogs and decisions.
 */

/** Odoo's `type_tax_use` values used by the regime catalog. */
export type EsRegimeUse = 'sale' | 'purchase';

/**
 * `REGIME_CODES_BY_USE` (l10n_es/models/account_tax.py:7-19): the default
 * catalog for a company with no EDI enabled. A code with a `_sale`/`_purchase`
 * suffix has a different meaning per use and is disambiguated internally.
 */
export const REGIME_CODES_BY_USE: Readonly<Record<EsRegimeUse, readonly string[]>> = {
  sale: [
    '01',
    '03',
    '04',
    '05',
    '07',
    '08',
    '02_sale',
    '09_sale',
    '12_sale',
    '13_sale',
    '10',
    '11',
    '14_sale',
    '15',
    '17',
  ],
  purchase: [
    '01',
    '03',
    '04',
    '05',
    '07',
    '08',
    '02_purchase',
    '09_purchase',
    '12_purchase',
    '13_purchase',
  ],
};

/**
 * `REGIME_CODES_IGIC_SALE_EXTRA` (account_tax.py:21): added to the sale
 * catalog under IGIC. The IGIC purchase codes are numbered differently.
 */
export const REGIME_CODES_IGIC_SALE_EXTRA: readonly string[] = [
  '17_igic_sale',
  '18_igic_sale',
  '19_igic_sale',
];

/**
 * `_l10n_es_regime_available_codes` (l10n_es/models/res_company.py:41-52):
 * the codes valid for a use and applicability. Under IGIC ('03') on sales,
 * '17' (OSS/IOSS, an EU-only regime that does not exist in Canarias) is
 * removed and the IGIC extras are appended. An unknown use has no codes.
 */
export function regimeAvailableCodes(
  use: string,
  applicability?: string | null,
): readonly string[] {
  const codes = REGIME_CODES_BY_USE[use as EsRegimeUse] ?? [];
  if (use === 'sale' && applicability === '03') {
    return [...codes.filter((code) => code !== '17'), ...REGIME_CODES_IGIC_SALE_EXTRA];
  }
  return codes;
}

/**
 * `_l10n_es_special_vat_regime_codes` (res_company.py:32-39): the default
 * regime code per company special regime. An unset or unknown regime falls
 * back to '01' at the call site.
 */
export const SPECIAL_VAT_REGIME_CODES: Readonly<Record<string, string>> = {
  cash_basis: '07',
  equivalence_surcharge: '18_iva',
  reagyp: '19_iva',
  simplified: '20',
};

/** The '01' fallback of `_compute_l10n_es_regime_code` (account_move.py:152). */
export const DEFAULT_REGIME_CODE = '01';

/** The company special-regime selection (res_company.py:15-22). */
export const SPECIAL_VAT_REGIME_SELECTION: readonly (readonly [string, string])[] = [
  ['cash_basis', 'Cash Basis'],
  ['equivalence_surcharge', 'Equivalence Surcharge'],
  ['reagyp', 'REAGYP'],
  ['simplified', 'Simplified'],
];

/**
 * `_l10n_es_regime_code_labels` (account_tax.py:104-137): {code: label} for
 * the codes shared across EDI modules. English source strings only.
 */
export const REGIME_CODE_LABELS: Readonly<Record<string, string>> = {
  '01': '01 - General regime operation',
  '03': "03 - Used goods, art, antiques and collectors' items",
  '04': '04 - Investment gold',
  '05': '05 - Travel agencies',
  '07': '07 - Cash basis criterion',
  '08': '08 - IPSI / IGIC',
  '02_sale': '02 - Export',
  '02_purchase': '02 - REAGYP compensations on purchases',
  '09_sale': '09 - Intermediary agencies (4th Additional Provision, RD 1619/2012)',
  '09_purchase': '09 - Intra-Community acquisitions',
  '12_sale': '12 - Business premises lease not subject to withholding',
  '12_purchase': '12 - Business premises lease',
  '13_sale': '13 - Business premises lease subject and not subject to withholding',
  '13_purchase': '13 - Import without customs declaration (DUA)',
  '10': '10 - Collections on behalf of third parties',
  '11': '11 - Lease subject to withholding',
  '14_sale': '14 - Pending VAT — public works certifications (public administrations)',
  '15': '15 - Pending VAT — continuous supply contracts',
  '17': '17 - OSS and IOSS',
  '17_igic_sale': '17 - Special regime for retail traders',
  '18_igic_sale': '18 - Special regime for small businesses or professionals',
  '19_igic_sale': '19 - Exempt domestic operations (Art. 25, Law 19/1994)',
};

/**
 * `_l10n_es_regime_code_aeat` (account_tax.py:139-142): strip the internal
 * disambiguation suffix ('11_vf' -> '11') to get the raw AEAT value.
 */
export function regimeCodeAeat(code: string | false | null): string | false {
  return code ? code.split('_', 1)[0]! : false;
}

/** Python's code-point string order, used to keep Odoo's `sorted` results. */
function compareCodePoints(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * `_l10n_es_regime_code_selection` (account_tax.py:144-145): the labels
 * sorted by label text (Python sorts the item tuples by their second item).
 */
export function regimeCodeSelection(): readonly (readonly [string, string])[] {
  return Object.entries(REGIME_CODE_LABELS)
    .map(([code, label]) => [code, label] as const)
    .sort(
      ([leftCode, left], [rightCode, right]) =>
        compareCodePoints(left, right) || compareCodePoints(leftCode, rightCode),
    );
}

/** One tax's classification values, as the l10n_es fields store them. */
export interface EsTaxClassification {
  readonly type: string | null;
  readonly applicability: string | null;
}

/**
 * `_l10n_es_get_main_tax_types` (account_tax.py:85-86): the types that carry a
 * main tax role. A set in Odoo; membership only.
 */
export const MAIN_TAX_TYPES: ReadonlySet<string> = new Set([
  'exento',
  'sujeto',
  'sujeto_agricultura',
  'sujeto_isp',
  'no_sujeto',
  'no_sujeto_loc',
  'no_deducible',
]);

/** `_l10n_es_get_sujeto_tax_types` (account_tax.py:81-82). */
export const SUJETO_TAX_TYPES: readonly string[] = ['sujeto', 'sujeto_isp', 'sujeto_agricultura'];

/**
 * `_l10n_es_get_applicability` (account_tax.py:88-95): the applicability of
 * the first main tax, or false when there is no main tax or it is unset.
 */
export function taxApplicability(taxes: readonly EsTaxClassification[]): string | false {
  const main = taxes.find((tax) => tax.type !== null && MAIN_TAX_TYPES.has(tax.type));
  return main?.applicability || false;
}

/** The tax type, exempt reason and applicability selections (account_tax.py:27-67). */
export const ES_EXEMPT_REASON_SELECTION: readonly (readonly [string, string])[] = [
  ['E1', 'Art. 20'],
  ['E2', 'Art. 21'],
  ['E3', 'Art. 22'],
  ['E4', 'Art. 23 y 24'],
  ['E5', 'Art. 25'],
  ['E6', 'Otros'],
];

export const ES_TAX_TYPE_SELECTION: readonly (readonly [string, string])[] = [
  ['exento', 'Exento'],
  ['sujeto', 'Sujeto o ISP intracomunitario'],
  ['sujeto_agricultura', 'Sujeto Agricultura'],
  ['sujeto_isp', 'Sujeto ISP'],
  ['no_sujeto', 'No Sujeto'],
  ['no_sujeto_loc', 'No Sujeto por reglas de Localization'],
  ['no_deducible', 'No Deducible'],
  ['retencion', 'Retencion'],
  ['recargo', 'Recargo de Equivalencia'],
  ['dua', 'DUA'],
  ['ignore', 'Ignore even the base amount'],
];

/** The l10n_es_type default (account_tax.py:38-53). */
export const ES_TAX_TYPE_DEFAULT = 'sujeto';

export const ES_APPLICABILITY_SELECTION: readonly (readonly [string, string])[] = [
  ['01', 'VAT'],
  ['02', 'IPSI'],
  ['03', 'IGIC'],
];

/**
 * `_compute_l10n_es_regime_code` on account.tax (account_tax.py:159-163):
 * a current code that is not valid for the tax's use/applicability is
 * cleared.
 */
export function validTaxRegimeCode(
  currentCode: string | false,
  validCodes: readonly string[],
): string | false {
  return currentCode && validCodes.includes(currentCode) ? currentCode : false;
}

/** One product line's flattened tax hierarchy regime codes. */
export type EsLineRegimeCodes = readonly (string | null)[];

/** Input of the move regime-code compute. */
export interface EsMoveRegimeCodesInput {
  readonly state: string;
  readonly currentRegimeCode: string | false;
  readonly specialVatRegime: string | false;
  /** One entry per product display line; nulls are taxes without a code. */
  readonly lineRegimeCodes: readonly EsLineRegimeCodes[];
}

/** The primary and additional code chosen for a move. */
export interface EsMoveRegimeCodes {
  readonly primary: string;
  readonly additional: string | false;
}

/**
 * `_compute_l10n_es_regime_code` on account.move (account_move.py:141-166).
 * Returns null when Odoo's guard keeps the posted move's existing code (both
 * fields are left untouched). Otherwise each line contributes its tax codes,
 * or the company default when it has none, and the distinct codes are ordered
 * by the hard-coded priority (07, 05, 03/08, then the rest by code); the first
 * two become the primary and additional codes.
 */
export function computeMoveRegimeCodes(input: EsMoveRegimeCodesInput): EsMoveRegimeCodes | null {
  if (input.state === 'posted' && input.currentRegimeCode) return null;
  const defaultCode = SPECIAL_VAT_REGIME_CODES[input.specialVatRegime || ''] ?? DEFAULT_REGIME_CODE;
  const codes = new Set<string>();
  for (const lineCodes of input.lineRegimeCodes) {
    const present = lineCodes.filter((code): code is string => Boolean(code));
    if (present.length > 0) {
      for (const code of present) codes.add(code);
    } else {
      codes.add(defaultCode);
    }
  }
  const priorities: Readonly<Record<string, number>> = { '07': 0, '05': 1, '03': 2, '08': 2 };
  const sorted = [...codes].sort((left, right) => {
    const byPriority = (priorities[left] ?? 99) - (priorities[right] ?? 99);
    return byPriority !== 0 ? byPriority : compareCodePoints(left, right);
  });
  return {
    primary: sorted[0] ?? defaultCode,
    additional: sorted.length > 1 ? sorted[1]! : false,
  };
}
