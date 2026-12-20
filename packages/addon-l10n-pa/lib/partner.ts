// Pure partner behavior of Odoo 20 l10n_pa.
// Sources: odoo-old/addons/l10n_pa/models/res_partner.py:10-46 and
// odoo-old/addons/l10n_pa/tools/partner_identifiers.py:6-14.

/** Metadata of one additional partner identifier (Odoo's identifier dict). */
export interface PaIdentifierMetadata {
  readonly sequence: number;
  readonly label: string;
  readonly help: string;
  readonly category: string;
  readonly countries: readonly string[];
}

/**
 * `PA_ADDITIONAL_IDENTIFIERS_METADATA` (tools/partner_identifiers.py:6-14):
 * the Panamanian cédula identifier. Odoo wraps label and help in
 * LazyTranslate; the English source strings are kept here.
 */
export const PA_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<Record<string, PaIdentifierMetadata>> = {
  PA_CEDULA: {
    sequence: 2,
    label: 'Cédula',
    help: 'Panama national identification number for individuals.',
    category: 'CN',
    countries: ['PA'],
  },
};

/**
 * `_get_all_additional_identifiers_metadata` (res_partner.py:41-46): the
 * base metadata overridden by the PA entries of the same key (dict unpacking
 * order, PA last).
 */
export function paAllAdditionalIdentifiersMetadata(
  base: Readonly<Record<string, PaIdentifierMetadata>>,
): Readonly<Record<string, PaIdentifierMetadata>> {
  return { ...base, ...PA_ADDITIONAL_IDENTIFIERS_METADATA };
}

/**
 * `_formatting_address_fields` (res_partner.py:36-39): the base address
 * fields plus the related corregimiento name.
 */
export function paFormattingAddressFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'l10n_pa_corregimiento_name'];
}

/** One domain leaf, in Odoo's `[field, operator, value]` shape. */
export type PaDomainLeaf = readonly [field: string, operator: string, value: string | null];

/**
 * The corregimiento field domain (res_partner.py:13):
 * `[('city_id', '=?', city_id)]`. Odoo's `=?` operator ignores the leaf when
 * the value is falsy and behaves as `=` otherwise; the domain is returned
 * verbatim so consumers apply that rule.
 */
export function paCorregimientoDomain(cityId: string | null): readonly PaDomainLeaf[] {
  return [['city_id', '=?', cityId]];
}

/** The city/corregimiento values the onchanges read. */
export interface PaPartnerCityState {
  readonly cityId: string | null;
  readonly corregimientoCityId: string | null;
}

/** Fields an onchange assigns; an absent key means no write. */
export interface PaPartnerOnchangeResult {
  readonly cityId?: string;
  readonly corregimientoId?: null;
}

/**
 * `_onchange_l10n_pa_corregimiento` (res_partner.py:26-29): selecting a
 * corregimiento copies its district into `city_id`. Odoo assigns
 * unconditionally when a corregimiento is set; assigning the same value is a
 * no-op, so the result omits an unchanged city.
 */
export function onchangePaCorregimiento(state: PaPartnerCityState): PaPartnerOnchangeResult {
  if (state.corregimientoCityId === null) return {};
  if (state.cityId === state.corregimientoCityId) return {};
  return { cityId: state.corregimientoCityId };
}

/**
 * `_onchange_l10n_pa_city_id` (res_partner.py:31-34): when the district
 * changes to one that does not own the selected corregimiento, the
 * corregimiento is cleared.
 */
export function onchangePaCityId(state: PaPartnerCityState): PaPartnerOnchangeResult {
  if (
    state.cityId !== null &&
    state.corregimientoCityId !== null &&
    state.corregimientoCityId !== state.cityId
  ) {
    return { corregimientoId: null };
  }
  return {};
}
