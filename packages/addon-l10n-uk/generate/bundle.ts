/**
 * One-off generator for the United Kingdom (l10n_uk) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_uk template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-uk/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_uk/data/template/account.tax-uk.csv
 *   addons/l10n_uk/data/template/account.tax.group-uk.csv
 *   addons/l10n_uk/data/template/account.fiscal.position-uk.csv
 *   addons/l10n_uk/data/template/account.account-uk.csv
 *   addons/l10n_uk/data/country_group.xml
 *   addons/l10n_uk/data/account_tax_report_data.xml (counts only)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Tax tags split on TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The report XML is counted, not parsed into the bundle: 1 report,
 * 12 lines, 9 expressions, 8 with engine tax_tags. Its tag formulas are
 * the numeric tag names the tax CSV also uses; the loader creates those
 * tags directly (account.report rows are out of scope, recorded in
 * docs/diff/tax.md).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeWithAliases, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = resolve(repoRoot, '../odoo-old/addons/l10n_uk');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

const TAX_TAG_DELIMITER = '||';

// The United Kingdom's res.country code is GB (the xmlid is base.uk);
// Northern Ireland is XI (base.xi).
const COUNTRY_CODE_ALIASES: Record<string, string> = { UK: 'GB' };

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
      const rec = res.get(lastId);
      if (rec) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          rec.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const rec = res.get(lastId);
    if (!rec) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        rec.repartition.push({});
      }
      const line = rec.repartition[rec.repartition.length - 1];
      if (line) line[fname] = value;
    }
  }
  return res;
}

const taxRows = await readCsv('data/template/account.tax-uk.csv');
const groupRows = await readCsv('data/template/account.tax.group-uk.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-uk.csv');
const accountRows = await readCsv('data/template/account.account-uk.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', ''),
    description: top['description'] ? translated(top['description'], '') : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    sequence: Number(top['sequence'] ?? '1'),
    active: boolOf(top['active'] ?? '') ?? true,
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    includeBaseAmount: false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  countryCode: countryCodeWithAliases(r['country_id'] ?? '', COUNTRY_CODE_ALIASES) ?? 'GB',
  precedingSubtotal: r['preceding_subtotal'] ? translated(r['preceding_subtotal'], '') : null,
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  countryCode: countryCodeWithAliases(r['country_id'] ?? '', COUNTRY_CODE_ALIASES),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

// country_group.xml: res.country.group records with code, name and
// country_ids refs.
const countryGroupXml = await readText('data/country_group.xml');
const countryGroups = [
  ...countryGroupXml.matchAll(
    /<record id="([^"]+)" model="res\.country\.group">([\s\S]*?)<\/record>/g,
  ),
].map((m) => {
  const body = m[2] ?? '';
  const field = (name: string): string => {
    const f = new RegExp(`<field name="${name}"[^>]*>([^<]*)</field>`).exec(body);
    return f?.[1]?.trim() ?? '';
  };
  // country_ids is a self-closing eval attribute; the record body holds
  // only base country refs, so scan it directly.
  const countryCodes = [...body.matchAll(/ref\('base\.([a-z]+)'\)/g)].map((x) => {
    const code = (x[1] ?? '').toUpperCase();
    return COUNTRY_CODE_ALIASES[code] ?? code;
  });
  return {
    xmlid: m[1] ?? '',
    code: field('code'),
    name: translated(field('name'), ''),
    countryCodes: [...new Set(countryCodes)],
  };
});

const tagNames: string[] = [];
const tagSeen = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!tagSeen.has(name)) {
        tagSeen.add(name);
        tagNames.push(name);
      }
    }
  }
}

// Report structure counts (not loaded; see the header).
const reportXml = await readText('data/account_tax_report_data.xml');
const reportCounts = {
  reports: (reportXml.match(/model="account\.report"/g) ?? []).length,
  lines: (reportXml.match(/model="account\.report\.line"/g) ?? []).length,
  expressions: (reportXml.match(/model="account\.report\.expression"/g) ?? []).length,
  taxTagsExpressions: (reportXml.match(/<field name="engine">tax_tags<\/field>/g) ?? []).length,
};

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  countryGroups: countryGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  filiationLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  reportLines: reportCounts.lines,
  reportExpressions: reportCounts.expressions,
  reportTaxTagsExpressions: reportCounts.taxTagsExpressions,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 119,
  taxGroups: 4,
  fiscalPositions: 3,
  countryGroups: 1,
  taxes: 17,
  percentTaxes: 17,
  groupTaxes: 0,
  repartitionLines: 76,
  tagNames: 8,
  filiationLinks: 0,
  alternativeLinks: 19,
  fiscalPositionLinks: 18,
  reportLines: 12,
  reportExpressions: 9,
  reportTaxTagsExpressions: 8,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTaxXmlids.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(alt))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_uk',
    template: 'uk',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-uk.csv',
      'data/template/account.tax.group-uk.csv',
      'data/template/account.fiscal.position-uk.csv',
      'data/template/account.account-uk.csv',
      'data/country_group.xml',
    ],
    reportXml: 'data/account_tax_report_data.xml (counted only; account.report rows not loaded)',
  },
  counts,
  reportCounts,
  accounts,
  taxGroups,
  fiscalPositions,
  countryGroups,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
