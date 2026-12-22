/**
 * One-off generator for the Croatia-Kuna (l10n_hr_kuna) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_hr_kuna template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-hr-kuna/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_hr_kuna/data/template/account.tax-hr_kuna.csv
 *   addons/l10n_hr_kuna/data/template/account.tax.group-hr_kuna.csv
 *   addons/l10n_hr_kuna/data/template/account.fiscal.position-hr_kuna.csv
 *   addons/l10n_hr_kuna/data/template/account.account-hr_kuna.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): a row with an `id` starts a
 * record; following rows without an `id` are continuations that append one
 * one2many entry each (repartition lines for taxes, account mappings for
 * fiscal positions). Empty values are skipped. Tax tags split on
 * TAX_TAG_DELIMITER '||'. account_tax_report_data.xml is parsed by
 * generate/report.ts, not here.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// The pinned Odoo tree usually sits next to the repo; ODOO_OLD_ROOT overrides
// the location without baking a machine path into the generator.
const odooOldRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOldRoot, 'addons/l10n_hr_kuna');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const TAX_TAG_DELIMITER = '||';

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

interface TranslatedText {
  en_US?: string;
}

function translated(base: string): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  return out;
}

function splitList(value: string, separator: string): readonly string[] {
  return value === '' ? [] : value.split(separator).filter((part) => part !== '');
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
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
    const record = lastId ? parsed.get(lastId) : undefined;
    if (!record) continue;
    const paths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!paths.has(path)) {
        paths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return parsed;
}

const taxRows = await readCsv('data/template/account.tax-hr_kuna.csv');
const groupRows = await readCsv('data/template/account.tax.group-hr_kuna.csv');
const positionRows = await readCsv('data/template/account.fiscal.position-hr_kuna.csv');
const accountRows = await readCsv('data/template/account.account-hr_kuna.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const parsed = parsedTaxes.get(xmlid);
  if (!parsed) throw new Error(`internal: missing parsed tax ${xmlid}`);
  const top = parsed.top;
  return {
    xmlid,
    sequence: Number(top['sequence'] ?? '0'),
    name: translated(top['name'] ?? ''),
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    invoiceLegalNotes: top['invoice_legal_notes'] || null,
    repartitionLines: parsed.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'],
  name: translated(row['name'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

interface PositionDraft {
  xmlid: string;
  name: TranslatedText;
  sequence: number;
  autoApply: boolean;
  vatRequired: boolean;
  countryCode: string | null;
  countryGroupXmlid: string | null;
  accountMappings: { sourceXmlid: string; destinationXmlid: string }[];
}

const fiscalPositions: PositionDraft[] = [];
let lastPosition: PositionDraft | null = null;
for (const row of positionRows) {
  if (row['id']) {
    lastPosition = {
      xmlid: row['id'],
      name: translated(row['name'] ?? ''),
      sequence: Number(row['sequence'] ?? '0'),
      autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
      vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
      countryCode: countryCodeOf(row['country_id'] ?? ''),
      countryGroupXmlid: row['country_group_id'] || null,
      accountMappings: [],
    };
    fiscalPositions.push(lastPosition);
  }
  if (!lastPosition) continue;
  const source = row['account_ids/account_src_id'];
  const destination = row['account_ids/account_dest_id'];
  if (source && destination) {
    lastPosition.accountMappings.push({ sourceXmlid: source, destinationXmlid: destination });
  }
}

const accounts = accountRows.map((row) => ({
  xmlid: row['id'],
  code: row['code'] ?? '',
  name: translated(row['name'] ?? ''),
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
}));

const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const tag of line.tagNames) {
      if (!seenTags.has(tag)) {
        seenTags.add(tag);
        tagNames.push(tag);
      }
    }
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountLinks: fiscalPositions.reduce((n, p) => n + p.accountMappings.length, 0),
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  alternativeLinks: taxes.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0),
  accountLinks: taxes.reduce(
    (n, tax) => n + tax.repartitionLines.filter((line) => line.accountXmlid !== null).length,
    0,
  ),
};

const expected: Partial<Record<keyof typeof counts, number>> = {
  accountRows: 1674,
  taxGroups: 5,
  fiscalPositions: 4,
  fiscalPositionAccountLinks: 3,
  taxes: 33,
  percentTaxes: 33,
  groupTaxes: 0,
  repartitionLines: 140,
  tagNames: 30,
  alternativeLinks: 5,
  fiscalPositionLinks: 33,
  accountLinks: 52,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((account) => account.xmlid));
const taxXmlidSet = new Set(taxXmlids);
const groupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const positionXmlids = new Set(fiscalPositions.map((position) => position.xmlid));
for (const tax of taxes) {
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(position))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
  }
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const position of fiscalPositions) {
  for (const mapping of position.accountMappings) {
    for (const xmlid of [mapping.sourceXmlid, mapping.destinationXmlid]) {
      if (!accountXmlids.has(xmlid)) {
        throw new Error(`dangling fiscal position account: ${position.xmlid} -> ${xmlid}`);
      }
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_hr_kuna',
    template: 'hr_kuna',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-hr_kuna.csv',
      'data/template/account.tax.group-hr_kuna.csv',
      'data/template/account.fiscal.position-hr_kuna.csv',
      'data/template/account.account-hr_kuna.csv',
    ],
    reportXml: 'data/account_tax_report_data.xml (see lib/report.json)',
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
