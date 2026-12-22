// ClaveRegimen catalogs. Source: const.py:3-27 (and the AEAT DsRegistroVeriFactu lists L8A/L8B
// cited there).

// Shared-core codes also valid for VeriFactu, sale side only (excludes '11'/'12_sale'/'13_sale':
// VeriFactu uses its own '11_vf' instead).
export const VERIFACTU_SHARED_CODES: readonly string[] = [
  '01',
  '02_sale',
  '03',
  '04',
  '05',
  '07',
  '08',
  '09_sale',
  '10',
  '14_sale',
  '15',
];

// L8A: valid when the tax applicability is IVA (or IPSI/"Other", which fall back to this
// list -- the AEAT spec doesn't define a distinct list for those, see l10n_es_applicability).
export const VERIFACTU_REGIME_CODES_IVA: readonly string[] = [
  ...VERIFACTU_SHARED_CODES,
  '11_vf',
  '17',
  '18_iva',
  '19_iva',
  '20',
];

// L8B: valid when the tax applicability is IGIC. No '20' equivalent exists.
export const VERIFACTU_REGIME_CODES_IGIC: readonly string[] = [
  ...VERIFACTU_SHARED_CODES,
  '11_vf',
  '17_igic_sale',
  '18_igic_sale',
  '19_igic_sale',
];

/**
 * `_verifactu_valid_clave_regimen` (verifactu_document.py:32-38): the valid ClaveRegimen
 * values for a tax applicability, stripped of their disambiguation suffix. IGIC ('03') has
 * its own list; IPSI and unset fall back to the IVA list.
 */
export function validClaveRegimen(applicability: string | null | undefined): Set<string> {
  const codes = applicability === '03' ? VERIFACTU_REGIME_CODES_IGIC : VERIFACTU_REGIME_CODES_IVA;
  return new Set(codes.map((code) => code.split('_')[0]!));
}

/**
 * `_l10n_es_regime_available_codes` (res_company.py:57-65): a Veri*Factu company restricts
 * sale taxes to the Veri*Factu catalog (IGIC when the applicability is '03', IVA otherwise);
 * purchase taxes and non-Verifactu companies fall back to the shared catalog.
 */
export function availableRegimeCodes(input: {
  use: string;
  applicability?: string | null;
  verifactuRequired: boolean;
  fallbackCodes: readonly string[];
}): readonly string[] {
  if (input.verifactuRequired && input.use === 'sale') {
    return input.applicability === '03' ? VERIFACTU_REGIME_CODES_IGIC : VERIFACTU_REGIME_CODES_IVA;
  }
  return input.fallbackCodes;
}
