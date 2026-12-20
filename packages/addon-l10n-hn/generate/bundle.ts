/**
 * One-off generator for the Honduras (l10n_hn) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_hn template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-hn/generate/bundle.ts
 *
 * ODOO_OLD defaults to the sibling checkout at <repo>/../odoo-old.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_hn/data/template/account.account-hn.csv
 *   addons/l10n_hn/data/template/account.tax.group-hn.csv
 *   addons/l10n_hn/data/template/account.tax-hn.csv
 *   addons/l10n_hn/models/template_hn.py (code_digits only; asserted)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400). Empty values are
 * skipped. Translation columns keep their source suffix (name@es is the
 * "es" entry of HnTranslatedText). The tax CSV has no factor_percent,
 * use_in_tax_closing, tag_ids, include_base_amount, sequence or active
 * columns, so Odoo's defaults apply and are recorded explicitly.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_hn');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/**
 * _parse_csv groups continuation rows (empty id) under the last named record;
 * every path column group on a row starts one one2many command.
 */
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

const accountRows = await readCsv('data/template/account.account-hn.csv');
const groupRows = await readCsv('data/template/account.tax.group-hn.csv');
const taxRows = await readCsv('data/template/account.tax-hn.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', { es: r['name@es'] ?? '' }),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  // No parent_id column in the HN template.
  parentXmlid: r['parent_id'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', { es: r['name@es'] ?? '' }),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? '',
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', {}),
    description: top['description']
      ? translated(top['description'], { es: top['description@es'] ?? '' })
      : null,
    invoiceLabel: top['invoice_label']
      ? translated(top['invoice_label'], { es: top['invoice_label@es'] ?? '' })
      : null,
    amount: top['amount'] ?? null,
    // No amount_type column: Odoo's default applies (account_tax.py:67).
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    priceIncludeOverride: top['price_include_override'] || null,
    // No include_base_amount column: Odoo's Boolean default is false.
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      // factor_percent default 100 (account_tax.py:5220-5226).
      factorPercent: line['factor_percent'] || '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxAccountRefs = taxes.reduce(
  (sum, t) => sum + t.repartitionLines.filter((l) => l.accountXmlid !== null).length,
  0,
);
const uniqueTaxAccounts = new Set(
  taxes.flatMap((t) => t.repartitionLines.map((l) => l.accountXmlid).filter((x) => x !== null)),
);

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  taxAccountRefs,
  uniqueTaxAccounts: uniqueTaxAccounts.size,
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  // Company price-include default is tax_excluded (company.py:294-300).
  priceIncludedTaxes: taxes.filter((t) => t.priceIncludeOverride === 'tax_included').length,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 34,
  taxGroups: 1,
  taxes: 2,
  percentTaxes: 2,
  repartitionLines: 8,
  taxAccountRefs: 4,
  uniqueTaxAccounts: 2,
  tagNames: 0,
  fiscalPositionLinks: 0,
  originalTaxLinks: 0,
  priceIncludedTaxes: 1,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every reference resolves inside the bundle.
const accountXmlids = new Set(accounts.map((a) => a.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

// The template declares code_digits '9' (template_hn.py:12) and every HN code
// already has that width, so Odoo's padding is the identity for this data.
const templateHn = await readText('models/template_hn.py');
if (!/['"]code_digits['"]:\s*['"]9['"]/.test(templateHn)) {
  throw new Error("template_hn.py no longer declares code_digits '9'");
}
for (const account of accounts) {
  if (account.code.length !== 9) {
    throw new Error(`account ${account.xmlid} code ${account.code} is not 9 characters`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_hn',
    template: 'hn',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-hn.csv',
      'data/template/account.tax.group-hn.csv',
      'data/template/account.tax-hn.csv',
      'models/template_hn.py',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
