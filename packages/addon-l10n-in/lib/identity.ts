// GSTIN/PAN/TAN identity rules of Odoo 20's l10n_in.
//
// GSTIN validation is Odoo's own regex list (base res_partner.py:2089-2101),
// with l10n_in's test-number escape hatch (l10n_in/models/res_partner.py:240-248).
// PAN validation is python-stdnum's `stdnum.in_.pan` (the library Odoo imports at
// l10n_in/models/res_partner.py:3 and l10n_in/models/l10n_in_pan_entity.py:1).
// Recordsets, the ORM search and the GST portal call are not ported.

/** One Indian state as the localization knows it: database id, name and GST TIN. */
export interface GstStateRef {
  readonly id: number;
  readonly name: string;
  /** `res.country.state.l10n_in_tin`: the first two GSTIN digits ('24' Gujarat, '96' foreign...). */
  readonly tin: string | null;
}

/**
 * GSTINs accepted regardless of their shape. Odoo keeps them because they are
 * the EDI test credentials even though they fail the regular expressions
 * (res_partner.py:240-248).
 */
export const TEST_GST_NUMBERS = ['36AABCT1332L011', '29AAGCB1286Q000'] as const;

/**
 * The six GSTIN shapes of base `check_vat_in` (res_partner.py:2089-2101), in
 * Odoo's order: normal/composite/casual, UN/ON body, revised NRI, NRI, TDS and
 * TCS GSTIN. Odoo uses `re.match` after a length-15 check; every pattern is
 * exactly 15 characters long, so the prefix match is a full match here too.
 */
const GSTIN_PATTERNS: readonly RegExp[] = [
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Z1-9A-J]{1}[0-9A-Z]{1}/, // Normal, Composite, Casual GSTIN
  /^[0-9]{4}[A-Z]{3}[0-9]{5}[UO]{1}[N][A-Z0-9]{1}/, // UN/ON Body GSTIN
  /^[0-9]{4}[A-Z]{3}[0-9]{5}[A-Z]{3}/, // Revised NRI GSTIN
  /^[0-9]{4}[A-Z]{3}[0-9]{5}[N][R][0-9A-Z]{1}/, // NRI GSTIN
  /^[0-9]{2}[A-Z]{4}[A-Z0-9]{1}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[DK]{1}[0-9A-Z]{1}/, // TDS GSTIN
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[C]{1}[0-9A-Z]{1}/, // TCS GSTIN
];

/**
 * `check_vat_in` (base res_partner.py:2089-2101, extended by l10n_in
 * res_partner.py:240-248): the two EDI test numbers are always valid,
 * otherwise a 15-character string matching one of the six shapes.
 */
export function checkVatIn(vat: string | null | undefined): boolean {
  if (!vat) return false;
  if ((TEST_GST_NUMBERS as readonly string[]).includes(vat)) return true;
  if (vat.length !== 15) return false;
  return GSTIN_PATTERNS.some((pattern) => pattern.test(vat));
}

/** PAN holder types of `stdnum.in_.pan` (the Odoo selection labels, l10n_in_pan_entity.py:13-25). */
export const PAN_ENTITY_TYPES = {
  a: 'Association of Persons',
  b: 'Body of Individuals',
  c: 'Company',
  f: 'Firms',
  g: 'Government',
  h: 'Hindu Undivided Family',
  j: 'Artificial Judicial Person',
  l: 'Local Authority',
  p: 'Individual',
  t: 'Association of Persons for a Trust',
  k: 'Krish (Trust Krish)',
} as const;

export type PanEntityType = keyof typeof PAN_ENTITY_TYPES;

const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/** `stdnum.in_.pan.compact`: remove every space and hyphen, then uppercase. */
function compactPan(value: string): string {
  return value.replace(/[ -]/g, '').toUpperCase();
}

/**
 * `stdnum.in_.pan.validate`/is_valid: ten characters, `AAAAA9999A`, a known
 * fourth-character holder type and a non-zero serial (`0000` is refused).
 */
export function isValidPan(value: string | null | undefined): boolean {
  if (!value) return false;
  const pan = compactPan(value);
  if (pan.length !== 10) return false;
  if (!PAN_PATTERN.test(pan)) return false;
  if (!(pan[3]!.toLowerCase() in PAN_ENTITY_TYPES)) return false;
  if (pan.slice(5, 9) === '0000') return false;
  return true;
}

/**
 * `l10n_in.pan.entity._compute_type` (l10n_in_pan_entity.py:82-89): the PAN's
 * fourth character as a lowercase holder-type key, or null when the PAN is
 * invalid.
 */
export function panEntityType(value: string | null | undefined): PanEntityType | null {
  if (!value || !isValidPan(value)) return null;
  return compactPan(value)[3]!.toLowerCase() as PanEntityType;
}

/**
 * The PAN embedded in a GSTIN: characters 3-12, uppercased
 * (res_partner.py:121-127 and the onchange at 226-235).
 */
export function panFromGstin(vat: string): string {
  return vat.slice(2, 12).toUpperCase();
}

/**
 * The TAN embedded in a GSTIN when those ten characters are not a valid PAN:
 * `^[A-Z]{4}[0-9]{5}[A-Z]$` (res_partner.py:121-127). Returns null when the
 * identifier is a valid PAN or is neither PAN nor TAN.
 */
export function tanFromGstin(vat: string): string | null {
  const identifier = panFromGstin(vat);
  if (isValidPan(identifier)) return null;
  return /^[A-Z]{4}[0-9]{5}[A-Z]$/.test(identifier) ? identifier : null;
}

/** The two-digit state TIN of a GSTIN (its first two characters). */
export function gstinStateTin(vat: string): string {
  return vat.slice(0, 2);
}

/**
 * Message of `_compute_l10n_in_gst_state_warning` (res_partner.py:53-73), or
 * null. When the fiscal country is India and the VAT is a valid GSTIN: a '99'
 * state code means the country should not be India, otherwise a state found by
 * TIN that differs from the partner's state gets a warning. Odoo returns the
 * translated (truncated) source strings; the English source is kept here.
 */
export function gstStateWarning(input: {
  readonly vat: string | null | undefined;
  readonly fiscalCountryCodes: readonly string[];
  readonly partnerStateId: number | null;
  readonly stateByTin: (tin: string) => GstStateRef | null;
}): {
  readonly code: 'country-should-be-other-than-india' | 'state-should-be';
  readonly state: GstStateRef | null;
  readonly message: string;
} | null {
  const { vat } = input;
  if (!input.fiscalCountryCodes.includes('IN') || !checkVatIn(vat)) return null;
  if (gstinStateTin(vat!) === '99') {
    return {
      code: 'country-should-be-other-than-india',
      state: null,
      message: "As per GSTN the country should be other than India, so it's recommended to",
    };
  }
  const state = input.stateByTin(gstinStateTin(vat!));
  if (!state || state.id === input.partnerStateId) return null;
  return {
    code: 'state-should-be',
    state,
    message: `As per GSTN the state should be ${state.name}, so it's recommended to`,
  };
}

/**
 * `display_pan_warning` (res_partner.py:75-79): a VAT exists, a PAN entity is
 * linked and its name differs from the GSTIN's PAN slice (no uppercase here).
 */
export function displayPanWarning(input: {
  readonly vat: string | null | undefined;
  readonly panEntityName: string | null | undefined;
}): boolean {
  return (
    Boolean(input.vat) &&
    Boolean(input.panEntityName) &&
    input.panEntityName !== input.vat!.slice(2, 12)
  );
}

/**
 * `onchange_vat` (res_partner.py:226-235): for a valid GSTIN, uppercase the VAT,
 * resolve the state by TIN and an existing PAN entity by the embedded PAN.
 * Returns null when Odoo's onchange does nothing.
 */
export function vatOnchangePlan(input: {
  readonly vat: string | null | undefined;
  readonly stateByTin: (tin: string) => GstStateRef | null;
  readonly panEntityByName: (pan: string) => string | null;
}): {
  readonly vat: string;
  readonly state: GstStateRef | null;
  readonly panEntityName: string | null;
} | null {
  if (!input.vat || !checkVatIn(input.vat)) return null;
  const vat = input.vat.toUpperCase();
  return {
    vat,
    state: input.stateByTin(vat.slice(0, 2)),
    panEntityName: input.panEntityByName(vat.slice(2, 12)),
  };
}

/**
 * `l10n_in.pan.entity._check_pan_name` (l10n_in_pan_entity.py:53-60): an
 * invalid PAN raises a validation error; null means accepted. The
 * `import_file` context bypass is a caller concern.
 */
export function panValidationMessage(name: string | null | undefined): string | null {
  if (!name || isValidPan(name)) return null;
  return `The entered PAN ${name} seems invalid. Please enter a valid PAN.`;
}

/**
 * The pure post-processing of `_l10n_in_get_partner_vals_by_vat`
 * (res_partner.py:250-261): keep only fields the partner model knows, replace
 * the country and state records by their ids and default the GST treatment to
 * 'regular'. The GST portal enrichment itself is not ported.
 */
export function gstPartnerValues(input: {
  readonly data: Readonly<Record<string, unknown>>;
  readonly knownFields: readonly string[];
}): Record<string, unknown> {
  const partnerData: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(input.data)) {
    if (input.knownFields.includes(field)) partnerData[field] = value;
  }
  const country = partnerData.country_id as { readonly id?: number } | null | undefined;
  const state = partnerData.state_id as { readonly id?: number } | null | undefined;
  partnerData.country_id = country?.id ?? null;
  partnerData.state_id = state?.id ?? null;
  partnerData.l10n_in_gst_treatment = partnerData.l10n_in_gst_treatment ?? 'regular';
  return partnerData;
}
