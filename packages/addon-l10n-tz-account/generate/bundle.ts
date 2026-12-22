/**
 * One-off generator for the Tanzania (l10n_tz_account) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_tz_account template sources and
 * emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-tz-account/generate/bundle.ts
 *
 * ODOO_OLD defaults to a sibling checkout ../odoo-old of the repository.
 *
 * Provenance:
 *   addons/l10n_tz_account/data/template/account.account-tz.csv
 *   addons/l10n_tz_account/data/template/account.tax.group-tz.csv
 *   addons/l10n_tz_account/data/template/account.tax-tz.csv
 *   addons/l10n_tz_account/data/template/account.fiscal.position-tz.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; every slash path on a row appends one nested record
 * (create_added is per row), so each tax CSV row contributes exactly one
 * repartition line. Empty values are skipped, '@' columns are translations,
 * and boolean/integer columns are literal-evaluated.
 *
 * The generator asserts every expected count and every xmlid reference and
 * fails loudly on drift. Data lives in lib/bundle.json (generated deployment
 * data, not linted source); lib/bundle.ts is its typed surface.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_tz_account');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

interface TranslatedText {
  en_US?: string;
  sw?: string;
}

function translated(base: string, sw: string): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  if (sw) out.sw = sw;
  return out;
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const last = xmlid.split('.').pop() ?? '';
  return last === '' ? null : last.toUpperCase();
}

function splitList(value: string, separator = ','): string[] {
  if (!value) return [];
  return value.split(separator).filter((entry) => entry !== '');
}

const TAX_TAG_DELIMITER = '||';

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const result = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!result.has(lastId)) result.set(lastId, { top: {}, repartition: [] });
      const record = result.get(lastId) as ParsedTax;
      for (const [key, value] of Object.entries(row)) {
        // Odoo _parse_csv keeps '@' translation columns in the record values
        // (chart_template.py:1357-1362); slash paths are handled below.
        if (key === 'id' || !value || key.includes('/')) continue;
        record.top[key] = value;
      }
    }
    if (!lastId) continue;
    const record = result.get(lastId) as ParsedTax;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        record.repartition.push({});
      }
      record.repartition[record.repartition.length - 1][field] = value;
    }
  }
  return result;
}

const accountRows = await readCsv('data/template/account.account-tz.csv');
const groupRows = await readCsv('data/template/account.tax.group-tz.csv');
const taxRows = await readCsv('data/template/account.tax-tz.csv');
const positionRows = await readCsv('data/template/account.fiscal.position-tz.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] as string,
  name: translated(r['name'] ?? '', r['name@sw'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@sw'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid) as ParsedTax;
  const top = record.top;
  return {
    xmlid,
    // Raw CSV sequence; Odoo's account.tax default is 1 when absent.
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    name: translated(top['name'] ?? '', top['name@sw'] ?? ''),
    description:
      top['description'] || top['description@sw']
        ? translated(top['description'] ?? '', top['description@sw'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@sw']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@sw'] ?? '')
        : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? ''),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? ''),
    // The CSV has no include_base_amount column: Odoo default false.
    includeBaseAmount: false,
    repartitionLines: record.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const fiscalPositions = positionRows.map((r) => ({
  xmlid: r['id'] as string,
  // account.fiscal.position.sequence defaults to 10 when the CSV is empty
  // (addons/account/models/partner.py), and empty booleans are not written.
  sequence: r['sequence'] ? Number(r['sequence']) : 10,
  name: translated(r['name'] ?? '', r['name@sw'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!seenTags.has(name)) {
        seenTags.add(name);
        tagNames.push(name);
      }
    }
  }
}

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 164,
  taxGroups: 2,
  fiscalPositions: 4,
  taxes: 10,
  repartitionLines: 40,
  tagNames: 15,
  fiscalPositionLinks: 12,
  originalTaxLinks: 7,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every xmlid reference must resolve inside the bundle.
const accountXmlids = new Set(accounts.map((row) => row.xmlid));
const groupXmlids = new Set(taxGroups.map((row) => row.xmlid));
const positionXmlids = new Set(fiscalPositions.map((row) => row.xmlid));
const knownTaxXmlids = new Set(taxXmlids);
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(position)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
    }
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const group of taxGroups) {
  if (group.countryCode !== 'TZ') throw new Error(`tax group country: ${group.xmlid}`);
}

const bundle = {
  provenance: {
    module: 'l10n_tz_account',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-tz.csv',
      'data/template/account.tax.group-tz.csv',
      'data/template/account.tax-tz.csv',
      'data/template/account.fiscal.position-tz.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
  fiscalPositions,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
