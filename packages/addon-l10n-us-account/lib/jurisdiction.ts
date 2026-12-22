/**
 * account.tax US jurisdiction behavior of l10n_us_account.
 *
 * Sources: models/account_tax.py:9-36 (selection and field domains),
 * :62-69 (onchange) and views/account_tax_views.xml:9-47 (visibility,
 * required flags, child-tax domains and contexts).
 *
 * Domains and contexts keep Odoo's field names and `false` for an empty
 * many2one: they are values handed to an Odoo-shaped client, not Prisma rows.
 * Ids are bigint database ids; a new record's id is null here.
 */

/** Odoo selection (account_tax.py:9-18). */
export const US_JURISDICTION_TYPES = [
  { value: 'state', label: 'State' },
  { value: 'county', label: 'County' },
  { value: 'city', label: 'City' },
  { value: 'special', label: 'Special' },
] as const;

export type UsJurisdictionType = (typeof US_JURISDICTION_TYPES)[number]['value'];

/** An Odoo domain: field, operator, value tuples. */
export type UsDomain = readonly (readonly [string, string, unknown])[];

/** An Odoo context: exact snake_case keys, values as the view writes them. */
export type UsContext = Readonly<Record<string, unknown>>;

/** l10n_us_state_id domain (account_tax.py:19-24): US states only. */
export const US_STATE_DOMAIN: UsDomain = [['country_id.code', '=', 'US']];

/** l10n_us_county_id domain (account_tax.py:25-30). */
export function usCountyDomain(stateId: bigint | null): UsDomain {
  return [['state_id', '=', stateId]];
}

/** l10n_us_city_id domain (account_tax.py:31-36). */
export function usCityDomain(stateId: bigint | null): UsDomain {
  return [['state_id', '=', stateId]];
}

/** One many2one value of the jurisdiction onchange. */
export interface UsJurisdictionRecord {
  readonly id: bigint;
  readonly stateId: bigint | null;
}

/** The record values _onchange_l10n_us_jurisdiction reads. */
export interface UsJurisdictionValues {
  readonly jurisdictionType: UsJurisdictionType | null;
  readonly stateId: bigint | null;
  readonly county: UsJurisdictionRecord | null;
  readonly city: UsJurisdictionRecord | null;
}

/** The fields the onchange writes. */
export interface UsJurisdictionResult {
  readonly stateId: bigint | null;
  readonly countyId: bigint | null;
  readonly cityId: bigint | null;
}

/**
 * _onchange_l10n_us_jurisdiction (account_tax.py:62-69): an empty type clears
 * the state; the county survives only for type 'county' with its state equal
 * to the (possibly just cleared) state, and likewise the city for 'city'.
 */
export function usJurisdictionOnchange(values: UsJurisdictionValues): UsJurisdictionResult {
  const stateId = values.jurisdictionType === null ? null : values.stateId;
  const countyId =
    values.jurisdictionType === 'county' &&
    values.county !== null &&
    values.county.stateId === stateId
      ? values.county.id
      : null;
  const cityId =
    values.jurisdictionType === 'city' && values.city !== null && values.city.stateId === stateId
      ? values.city.id
      : null;
  return { stateId, countyId, cityId };
}

/** What the tax form shows and requires. */
export interface UsTaxJurisdictionVisibility {
  /** The whole US group (country US, sale/purchase, not a group tax). */
  readonly showUsGroup: boolean;
  readonly showState: boolean;
  readonly requireState: boolean;
  readonly showCounty: boolean;
  readonly requireCounty: boolean;
  readonly showCity: boolean;
  readonly requireCity: boolean;
}

export interface UsTaxJurisdictionVisibilityInput {
  readonly countryCode: string | null;
  readonly typeTaxUse: string;
  readonly amountType: string;
  readonly jurisdictionType: UsJurisdictionType | null;
}

/**
 * The group and field visibility of account_tax_views.xml:9-23 as the negation
 * of each `invisible` expression; `required` is the same test for state,
 * county and city.
 */
export function usTaxJurisdictionVisibility(
  input: UsTaxJurisdictionVisibilityInput,
): UsTaxJurisdictionVisibility {
  const type = input.jurisdictionType;
  const isTax = input.typeTaxUse === 'sale' || input.typeTaxUse === 'purchase';
  return {
    showUsGroup: input.countryCode === 'US' && isTax && input.amountType !== 'group',
    showState: type !== null,
    requireState: type !== null,
    showCounty: type === 'county',
    requireCounty: type === 'county',
    showCity: type === 'city',
    requireCity: type === 'city',
  };
}

/**
 * The exempt/nontaxable child field is hidden when either parent field is set
 * (account_tax_views.xml:26, :38).
 */
export function usParentTaxFieldVisible(
  exemptParentId: bigint | null,
  nontaxableParentId: bigint | null,
): boolean {
  return exemptParentId === null && nontaxableParentId === null;
}

/**
 * The shared domain of l10n_us_exempt_tax_ids and l10n_us_nontaxable_tax_ids
 * (account_tax_views.xml:25, :37): not itself, and neither parent set.
 */
export function usChildTaxDomain(taxId: bigint | null): UsDomain {
  return [
    ['id', '!=', taxId],
    ['l10n_us_exempt_parent_tax_id', '=', false],
    ['l10n_us_nontaxable_parent_tax_id', '=', false],
  ];
}

/** The values the child-tax creation context copies (views:27-35, :39-47). */
export interface UsChildTaxContextSource {
  readonly typeTaxUse: string;
  readonly countryId: bigint | null;
  readonly jurisdictionType: UsJurisdictionType | null;
  readonly stateId: bigint | null;
  readonly countyId: bigint | null;
  readonly cityId: bigint | null;
}

/** The context shared by the exempt and nontaxable child fields. */
export function usChildTaxContext(source: UsChildTaxContextSource): UsContext {
  return {
    default_type_tax_use: source.typeTaxUse,
    default_country_id: source.countryId,
    default_amount: 0,
    default_l10n_us_jurisdiction_type: source.jurisdictionType,
    default_l10n_us_state_id: source.stateId,
    default_l10n_us_county_id: source.countyId,
    default_l10n_us_city_id: source.cityId,
  };
}

/** County creation context (account_tax_views.xml:16-19). */
export function usCountyContext(stateId: bigint | null): UsContext {
  return { default_state_id: stateId };
}

/** City creation context (account_tax_views.xml:20-23). */
export function usCityContext(stateId: bigint | null, countryId: bigint | null): UsContext {
  return { default_state_id: stateId, default_country_id: countryId };
}
