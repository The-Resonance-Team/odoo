// Chile reference catalogs carried by l10n_cl.
//
// Provenance: odoo-old (Odoo 20 @67611077d3ee), generated into
// catalogs.json by generate/bundle.ts from:
//   data/uom_data.xml            UoM SII codes
//   data/res.currency.csv        SII currency codes and short names
//   data/res_currency_data.xml   the UF, UTM and OTR currencies
//   data/res.country.csv         customs codes
//   data/res_partner.xml         the three reference partners
// These are data tables; the ORM records and their loading are out of scope.
import rawCatalogs from './catalogs.json';

export interface ClUomSiiCode {
  /** A base xmlid, e.g. 'uom.product_uom_unit'. */
  readonly xmlid: string;
  readonly siiCode: string | null;
}

export interface ClCurrencyCode {
  /** A base xmlid, e.g. 'base.USD'. */
  readonly xmlid: string;
  readonly currencyCode: string;
  readonly shortName: string;
}

export interface ClExtraCurrency {
  readonly xmlid: string;
  readonly name: string | null;
  readonly symbol: string | null;
  readonly rounding: number | null;
  readonly position: string | null;
  readonly unitLabel: string | null;
  readonly shortName: string | null;
  readonly currencyCode: string | null;
}

export interface ClCountryCustomsCode {
  /** A base xmlid, e.g. 'base.cl'. */
  readonly xmlid: string;
  readonly customsCode: string;
}

export interface ClReferencePartner {
  readonly xmlid: string;
  readonly name: string | null;
  readonly taxpayerType: string | null;
  readonly vat: string | null;
  readonly countryXmlid: string | null;
}

const catalog = rawCatalogs as {
  provenance: Record<string, unknown>;
  uomSiiCodes: readonly ClUomSiiCode[];
  currencies: readonly ClCurrencyCode[];
  extraCurrencies: readonly ClExtraCurrency[];
  countryCustomsCodes: readonly ClCountryCustomsCode[];
  referencePartners: readonly ClReferencePartner[];
};

export const CL_CATALOG_PROVENANCE = catalog.provenance;
export const CL_UOM_SII_CODES: readonly ClUomSiiCode[] = catalog.uomSiiCodes;
export const CL_CURRENCY_CODES: readonly ClCurrencyCode[] = catalog.currencies;
export const CL_EXTRA_CURRENCIES: readonly ClExtraCurrency[] = catalog.extraCurrencies;
export const CL_COUNTRY_CUSTOMS_CODES: readonly ClCountryCustomsCode[] =
  catalog.countryCustomsCodes;
export const CL_REFERENCE_PARTNERS: readonly ClReferencePartner[] = catalog.referencePartners;

const maps = {
  uom: new Map(CL_UOM_SII_CODES.map((row) => [row.xmlid, row.siiCode])),
  currency: new Map(CL_CURRENCY_CODES.map((row) => [row.xmlid, row])),
  country: new Map(CL_COUNTRY_CUSTOMS_CODES.map((row) => [row.xmlid, row.customsCode])),
};

/** The SII unit code of a base UoM xmlid, or undefined when the UoM has none. */
export function uomSiiCode(xmlid: string): string | null | undefined {
  return maps.uom.get(xmlid);
}

/** The SII currency code row of a base currency xmlid, or undefined. */
export function currencySiiCode(xmlid: string): ClCurrencyCode | undefined {
  return maps.currency.get(xmlid);
}

/** The Chile customs code of a base country xmlid (base.cl is 997), or undefined. */
export function countryCustomsCode(xmlid: string): string | undefined {
  return maps.country.get(xmlid);
}
