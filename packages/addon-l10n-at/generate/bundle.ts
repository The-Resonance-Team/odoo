/**
 * One-off generator for the Austrian chart/tax deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_at sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-at/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_at/data/template/account.account-at.csv
 *   addons/l10n_at/data/template/account.tax-at.csv
 *   addons/l10n_at/data/template/account.tax.group-at.csv
 *   addons/l10n_at/data/template/account.fiscal.position-at.csv
 *   addons/l10n_at/data/account_account_tag.xml
 *   addons/l10n_at/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, booleans/integers go through literal_eval, a new x2many line
 * starts whenever a row first carries a path key, and @-suffixed keys are
 * translations. Every expected count is asserted so drift fails loudly.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { csvTagsFrom, xmlTagsFrom } from './tags';
import { boolOf, countryCodeOf, intOf, splitList, translated } from './values';
import { parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_at');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

/** Odoo's whitespace normalization of a tag name (chart_template.py:1310-1336). */
function normalizeTagName(tag: string): string {
  return tag.trim().replace(/\s+/g, ' ');
}

interface X2mGroup {
  top: Record<string, string>;
  lines: Record<string, string>[];
}

/** Group CSV rows by xmlid and split path keys into x2many lines like _parse_csv. */
function groupX2m(rows: Record<string, string>[]): Map<string, X2mGroup> {
  const groups = new Map<string, X2mGroup>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!groups.has(lastId)) groups.set(lastId, { top: {}, lines: [] });
      const group = groups.get(lastId);
      if (group) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || key.includes('/') || !value) continue;
          group.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const group = groups.get(lastId);
    if (!group) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        group.lines.push({});
      }
      const line = group.lines[group.lines.length - 1];
      if (line) line[fname] = value;
    }
  }
  return groups;
}

// ---------------------------------------------------------------- accounts
const accountRows = await readCsv('data/template/account.account-at.csv');
const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', r['name@de'] ?? ''),
  code: r['code'] || null,
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  accountType: r['account_type'] ?? '',
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

// --------------------------------------------------------------- tax groups
const taxGroupRows = await readCsv('data/template/account.tax.group-at.csv');
const taxGroups = taxGroupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', r['name@de'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? '',
}));

// ---------------------------------------------------------- fiscal positions
const fpGroups = groupX2m(await readCsv('data/template/account.fiscal.position-at.csv'));
const fiscalPositions = [...fpGroups.entries()].map(([xmlid, group]) => ({
  xmlid,
  name: translated(group.top['name'] ?? '', group.top['name@de'] ?? ''),
  autoApply: boolOf(group.top['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(group.top['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(group.top['country_id'] ?? ''),
  countryGroupXmlid: group.top['country_group_id'] || null,
  sequence: intOf(group.top['sequence'] ?? ''),
  accountMappings: group.lines.map((line) => ({
    sourceXmlid: line['account_src_id'] ?? '',
    destXmlid: line['account_dest_id'] ?? '',
  })),
}));

// -------------------------------------------------------------------- taxes
const taxGroupsByXmlid = groupX2m(await readCsv('data/template/account.tax-at.csv'));
const taxes = [...taxGroupsByXmlid.entries()].map(([xmlid, group]) => {
  const top = group.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@de'] ?? ''),
    description: translated(top['description'] ?? '', top['description@de'] ?? ''),
    invoiceLabel: translated(top['invoice_label'] ?? '', top['invoice_label@de'] ?? ''),
    sequence: intOf(top['sequence'] ?? ''),
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    active: boolOf(top['active'] ?? ''),
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    invoiceLegalNotes: top['invoice_legal_notes'] || null,
    repartitionLines: group.lines.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', '||').map(normalizeTagName),
      accountXmlid: line['account_id'] || null,
      factorPercent: line['factor_percent'] || '100',
    })),
    defaultRepartitionLines: group.lines.length === 0,
  };
});

// --------------------------------------------------------------------- tags
const tagXmlRoot = parseXml(await readText('data/account_account_tag.xml'));
const xmlTags = xmlTagsFrom(tagXmlRoot);
const csvTags = csvTagsFrom(await readCsv('data/account.account.tag.csv'));

const tags = [...xmlTags, ...csvTags];

// ------------------------------------------------------------------- checks
const taxGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const taxXmlids = new Set(taxes.map((t) => t.xmlid));
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const tagXmlids = new Set(tags.map((t) => t.xmlid));

for (const tax of taxes) {
  if (tax.taxGroupXmlid && !taxGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const other of tax.originalTaxXmlids) {
    if (!taxXmlids.has(other))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${other}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const fp of fiscalPositions) {
  for (const mapping of fp.accountMappings) {
    if (!accountXmlids.has(mapping.sourceXmlid) || !accountXmlids.has(mapping.destXmlid)) {
      throw new Error(
        `dangling fiscal position account: ${fp.xmlid} -> ${mapping.sourceXmlid}/${mapping.destXmlid}`,
      );
    }
  }
}
const externalAccountTagRefs = new Set<string>();
for (const account of accounts) {
  for (const ref of account.tagXmlids) {
    const [module, ...rest] = ref.split('.');
    const bare = rest.join('.');
    if (module === 'l10n_at') {
      if (!tagXmlids.has(bare)) throw new Error(`dangling account tag: ${account.xmlid} -> ${ref}`);
    } else {
      externalAccountTagRefs.add(ref);
    }
  }
}

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountMappings: fiscalPositions.reduce((n, f) => n + f.accountMappings.length, 0),
  taxes: taxes.length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  taxesWithoutTemplateLines: taxes.filter((t) => t.defaultRepartitionLines).length,
  taxTagRefs: taxes.reduce(
    (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionTaxLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
  xmlTags: xmlTags.length,
  csvTags: csvTags.length,
  tags: tags.length,
  externalAccountTagRefs: externalAccountTagRefs.size,
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 238,
  taxGroups: 7,
  fiscalPositions: 4,
  fiscalPositionAccountMappings: 9,
  taxes: 61,
  repartitionLines: 258,
  taxesWithoutTemplateLines: 2,
  taxTagRefs: 254,
  fiscalPositionTaxLinks: 103,
  originalTaxLinks: 12,
  xmlTags: 81,
  csvTags: 950,
  tags: 1031,
  externalAccountTagRefs: 2,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (expected[key] !== -1 && counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_at',
    template: 'at',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-at.csv',
      'data/template/account.tax-at.csv',
      'data/template/account.tax.group-at.csv',
      'data/template/account.fiscal.position-at.csv',
      'data/account_account_tag.xml',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tags,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
