/** Country-level l10n_cl reference data: document types, tags, customs codes, currencies and UoM codes. */
import { readCsv, readText } from './chart';
import { boolOf, countryCodeOf, intOf, translations } from './values';
import { allRecords, fieldsOf, parseXml } from './xml';

export interface DocumentTypeRow {
  xmlid: string;
  sequence: number | null;
  code: string;
  name: Record<string, string>;
  reportName: Record<string, string>;
  internalType: string;
  docCodePrefix: string;
  countryCode: string | null;
  l10nClActive: boolean | null;
  active: boolean | null;
}

export interface AccountTagRow {
  xmlid: string;
  name: Record<string, string>;
  applicability: string;
  countryCode: string | null;
}

export interface UomSiiCodeRow {
  xmlid: string;
  siiCode: string;
}

export interface CountryCustomsRow {
  xmlid: string;
  customsCode: string;
}

export interface CurrencyCodeRow {
  xmlid: string;
  currencyCode: string;
  shortName: string;
}

export async function loadDocumentTypes(l10nDir: string): Promise<DocumentTypeRow[]> {
  const rows = await readCsv(l10nDir, 'data/l10n_latam.document.type.csv');
  return rows.map((r) => ({
    xmlid: r['id'] as string,
    sequence: intOf(r['sequence'] ?? ''),
    code: r['code'] ?? '',
    name: translations(r, 'name'),
    reportName: translations(r, 'report_name'),
    internalType: r['internal_type'] ?? '',
    docCodePrefix: r['doc_code_prefix'] ?? '',
    countryCode: countryCodeOf(r['country_id/id'] ?? ''),
    l10nClActive: boolOf(r['l10n_cl_active'] ?? ''),
    active: boolOf(r['active'] ?? ''),
  }));
}

/** account.account.tag records from l10n_cl_chart_data.xml and account_tax_tags_data.xml. */
export async function loadAccountTags(l10nDir: string): Promise<AccountTagRow[]> {
  const out: AccountTagRow[] = [];
  const sources = await Promise.all(
    ['data/l10n_cl_chart_data.xml', 'data/account_tax_tags_data.xml'].map(async (relPath) =>
      parseXml(await readText(l10nDir, relPath)),
    ),
  );
  for (const root of sources) {
    for (const record of allRecords(root)) {
      if (record.attrs.model !== 'account.account.tag') continue;
      const fields = fieldsOf(record);
      const name: Record<string, string> = {};
      for (const [key, value] of Object.entries(fields)) {
        if (key === 'name') name.en_US = value;
        else if (key.startsWith('name@')) name[key.slice('name@'.length)] = value;
      }
      out.push({
        xmlid: record.attrs.id as string,
        name,
        applicability: fields['applicability'] ?? '',
        countryCode: countryCodeOf(fields['country_id'] ?? ''),
      });
    }
  }
  return out;
}

export async function loadUomSiiCodes(l10nDir: string): Promise<UomSiiCodeRow[]> {
  const root = parseXml(await readText(l10nDir, 'data/uom_data.xml'));
  const out: UomSiiCodeRow[] = [];
  for (const record of allRecords(root)) {
    if (record.attrs.model !== 'uom.uom') continue;
    const fields = fieldsOf(record);
    out.push({ xmlid: record.attrs.id as string, siiCode: fields['l10n_cl_sii_code'] ?? '' });
  }
  return out;
}

export async function loadCountryCustoms(l10nDir: string): Promise<CountryCustomsRow[]> {
  const rows = await readCsv(l10nDir, 'data/res.country.csv');
  return rows.map((r) => ({
    xmlid: r['id'] as string,
    customsCode: r['l10n_cl_customs_code'] ?? '',
  }));
}

export async function loadCurrencyCodes(l10nDir: string): Promise<CurrencyCodeRow[]> {
  const rows = await readCsv(l10nDir, 'data/res.currency.csv');
  return rows.map((r) => ({
    xmlid: r['id'] as string,
    currencyCode: r['l10n_cl_currency_code'] ?? '',
    shortName: r['l10n_cl_short_name'] ?? '',
  }));
}
