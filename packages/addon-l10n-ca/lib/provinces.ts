// Canadian province/territory metadata, derived from the l10n_ca fiscal
// position template data (data/template/account.fiscal.position-ca_2023.csv)
// rather than transcribed by hand.
//
// Every province and territory has one auto-applied fiscal position whose
// state_ids is its `base.state_ca_<code>` record, plus a countryless
// International position (models/template_ca.py:57-66 only sequences the
// domestic ones).
import { CA_FISCAL_POSITIONS, type CaFiscalPositionBundleRow } from './bundle';

/** Province/territory codes in the order models/template_ca.py:59 lists them. */
export const CA_PROVINCE_CODES = [
  'AB',
  'BC',
  'MB',
  'NB',
  'NL',
  'NS',
  'NT',
  'NU',
  'ON',
  'PE',
  'QC',
  'SK',
  'YT',
] as const;

export type CaProvinceCode = (typeof CA_PROVINCE_CODES)[number];

export interface CaProvince {
  readonly code: CaProvinceCode;
  /** `base.state_ca_<code>`, e.g. `base.state_ca_on`. */
  readonly stateXmlid: string;
  readonly fiscalPositionXmlid: string;
  /** English fiscal position name, e.g. `Ontario (ON)`. */
  readonly name: string;
}

/** The countryless fiscal position used for international purchases. */
export const CA_INTERNATIONAL_FISCAL_POSITION_XMLID = 'fiscal_position_template_intl';

function provinceOf(code: CaProvinceCode): CaProvince {
  const stateXmlid = `base.state_ca_${code.toLowerCase()}`;
  const position = CA_FISCAL_POSITIONS.find((row) => row.stateXmlids.includes(stateXmlid));
  if (!position) throw new Error(`no l10n_ca fiscal position for ${stateXmlid}`);
  return {
    code,
    stateXmlid,
    fiscalPositionXmlid: position.xmlid,
    name: position.name.en_US ?? position.xmlid,
  };
}

export const CA_PROVINCES: readonly CaProvince[] = CA_PROVINCE_CODES.map(provinceOf);

/** Province by code, case-insensitive; null/empty and unknown codes return undefined. */
export function caProvince(code: string | null | undefined): CaProvince | undefined {
  if (!code) return undefined;
  const upper = code.toUpperCase();
  return CA_PROVINCES.find((province) => province.code === upper);
}

/** Province owning a `base.state_ca_*` xmlid, if any. */
export function caProvinceOfStateXmlid(
  stateXmlid: string | null | undefined,
): CaProvince | undefined {
  if (!stateXmlid) return undefined;
  return CA_PROVINCES.find((province) => province.stateXmlid === stateXmlid);
}

/** Fiscal position rows that carry a state (the 13 domestic ones). */
export const CA_DOMESTIC_FISCAL_POSITIONS: readonly CaFiscalPositionBundleRow[] =
  CA_FISCAL_POSITIONS.filter((row) => row.stateXmlids.length > 0);
