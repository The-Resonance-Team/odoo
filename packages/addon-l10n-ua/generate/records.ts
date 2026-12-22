/**
 * Pure record parsers for the Ukraine bundle generator: they turn the pinned
 * Odoo CSV/XML text into typed bundle rows and never read files themselves.
 */
import { boolOf, countryCodeOf, splitList, translated, type TranslatedText } from './values';

export interface AccountRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean | null;
  readonly code: string | null;
  readonly name: TranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly tagXmlids: readonly string[];
}

export interface TaxGroupRow {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly countryCode: string;
}

export interface RepartitionRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
}

export interface TaxRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly description: TranslatedText | null;
  readonly invoiceLabel: TranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly repartitionLines: readonly RepartitionRow[];
}

export interface AccountTagRow {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly applicability: string;
}

export function parseAccounts(rows: readonly Record<string, string>[]): AccountRow[] {
  return rows.map((row) => ({
    xmlid: row['id'] ?? '',
    parentXmlid: row['parent_id'] || null,
    active: boolOf(row['active'] ?? ''),
    code: row['code'] || null,
    name: translated(row['name'] ?? '', row['name@uk_UA'] ?? ''),
    accountType: row['account_type'] ?? '',
    reconcile: boolOf(row['reconcile'] ?? ''),
    tagXmlids: splitList(row['tag_ids'] ?? '', ','),
  }));
}

export function parseTaxGroups(rows: readonly Record<string, string>[]): TaxGroupRow[] {
  return rows.map((row) => ({
    xmlid: row['id'] ?? '',
    name: translated(row['name'] ?? '', row['name@uk_UA'] ?? ''),
    countryCode: countryCodeOf(row['country_id'] ?? '') ?? '',
  }));
}

interface ParsedTax {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/**
 * Odoo's CSV shape: a record's top fields sit on the first row and every
 * continuation row carries only the slash-separated repartition_line_ids
 * columns (account/models/chart_template.py:1347-1400).
 */
function parseTaxCsv(rows: readonly Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!parsed.has(lastId)) parsed.set(lastId, { top: {}, repartition: [] });
      const record = parsed.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    const record = parsed.get(lastId);
    if (!record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return parsed;
}

export function parseTaxes(rows: readonly Record<string, string>[]): TaxRow[] {
  const parsed = parseTaxCsv(rows);
  const xmlids = rows.filter((row) => row['id']).map((row) => row['id'] as string);
  return xmlids.map((xmlid) => {
    const record = parsed.get(xmlid);
    if (!record) throw new Error(`internal: missing parsed tax ${xmlid}`);
    const top = record.top;
    const sequence = Number(top['sequence']);
    if (!Number.isInteger(sequence)) throw new Error(`${xmlid}: sequence is not an integer`);
    return {
      xmlid,
      sequence,
      name: translated(top['name'] ?? '', top['name@uk_UA'] ?? ''),
      description: top['description'] ? translated(top['description'], '') : null,
      invoiceLabel: top['invoice_label']
        ? translated(top['invoice_label'], top['invoice_label@uk_UA'] ?? '')
        : null,
      amount: top['amount'] ?? null,
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? '',
      taxGroupXmlid: top['tax_group_id'] || null,
      repartitionLines: record.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        accountXmlid: line['account_id'] || null,
      })),
    };
  });
}

/** The account tag XML record; the module prefix is the owning addon's. */
export function parseAccountTags(xml: string): AccountTagRow[] {
  const records = [
    ...xml.matchAll(/<record id="([^"]+)" model="account\.account\.tag">([\s\S]*?)<\/record>/g),
  ];
  if (records.length !== 1) throw new Error('expected exactly one account.account.tag record');
  const record = records[0];
  if (!record?.[1] || !record[2]) throw new Error('unreadable account tag record');
  const fields = [...record[2].matchAll(/<field name="([^"]+)">([^<]*)<\/field>/g)].map(
    (match) => [match[1] as string, match[2] as string] as const,
  );
  if (fields.map(([name]) => name).join(',') !== 'name,name@uk_UA,applicability') {
    throw new Error('unexpected account tag fields');
  }
  const field = (name: string): string => fields.find(([key]) => key === name)?.[1] ?? '';
  return [
    {
      xmlid: `l10n_ua.${record[1]}`,
      name: translated(field('name'), field('name@uk_UA')),
      applicability: field('applicability'),
    },
  ];
}
