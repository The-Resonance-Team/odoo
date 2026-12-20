/**
 * One-off generator for the Bolivia (l10n_bo) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_bo template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-bo/generate/bundle.ts
 *
 * ODOO_OLD defaults to the sibling checkout at <repo>/../odoo-old.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_bo/data/template/account.{account,tax.group,tax,fiscal.position}-bo.csv
 *   addons/l10n_bo/models/template_bo.py (code_digits only; asserted)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Translation columns keep their source suffix (name@es is the "es" entry).
 * The tax CSV has no factor_percent, use_in_tax_closing, active, sequence or
 * name@es columns, so Odoo's defaults apply and are recorded explicitly.
 *
 * The generator asserts every expected count and fails loudly on drift; the
 * emitted JSON is deployment data, so run `bun fmt` on it after regenerating.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_bo');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const TAX_TAG_DELIMITER = '||';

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

const accountRows = await readCsv('data/template/account.account-bo.csv');
const groupRows = await readCsv('data/template/account.tax.group-bo.csv');
const taxRows = await readCsv('data/template/account.tax-bo.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-bo.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', { es: r['name@es'] ?? '' }),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  parentXmlid: r['parent_id'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', { es: r['name@es'] ?? '' }),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? '',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] ?? '',
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', { es: r['name@es'] ?? '' }),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const isGroup = top['amount_type'] === 'group';
  return {
    xmlid,
    name: translated(top['name'] ?? '', {}),
    description:
      top['description'] || top['description@es']
        ? translated(top['description'] ?? '', { es: top['description@es'] ?? '' })
        : null,
    invoiceLabel: top['invoice_label'] || null,
    // Group taxes carry no amount (Odoo default 0.0 applies); other taxes
    // keep the exact CSV decimal text.
    amount: isGroup ? null : (top['amount'] ?? null),
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    isBaseAffected: boolOf(top['is_base_affected'] ?? ''),
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    // include_base_amount is True on the IVA taxes; an empty cell means
    // Odoo's Boolean default false (account_tax.py:132-133).
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    priceIncludeOverride: top['price_include_override'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      // factor_percent default 100 (account_tax.py:5220-5226).
      factorPercent: line['factor_percent'] || '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

// Distinct tag names across all repartition lines, in first-seen order.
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
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  divisionTaxes: taxes.filter((t) => t.amountType === 'division').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  taxAccountRefs,
  uniqueTaxAccounts: uniqueTaxAccounts.size,
  tagNames: tagNames.length,
  childrenLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  priceIncludedTaxes: taxes.filter((t) => t.priceIncludeOverride === 'tax_included').length,
  priceExcludedTaxes: taxes.filter((t) => t.priceIncludeOverride === 'tax_excluded').length,
  // Only the explicit CSV values; is_base_affected defaults to True in Odoo
  // (account_tax.py:134-137), recorded as null here.
  isBaseAffectedExplicit: taxes.filter((t) => t.isBaseAffected !== null).length,
  includeBaseAmountTaxes: taxes.filter((t) => t.includeBaseAmount).length,
};

// Filled after the first audited run; see lib/bundle.ts provenance.
// Audited against the pinned source; see lib/bundle.ts provenance.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 127,
  taxGroups: 9,
  fiscalPositions: 3,
  taxes: 27,
  percentTaxes: 17,
  divisionTaxes: 7,
  groupTaxes: 3,
  repartitionLines: 96,
  taxAccountRefs: 32,
  uniqueTaxAccounts: 7,
  tagNames: 19,
  childrenLinks: 10,
  fiscalPositionLinks: 0,
  originalTaxLinks: 0,
  priceIncludedTaxes: 2,
  priceExcludedTaxes: 5,
  isBaseAffectedExplicit: 2,
  includeBaseAmountTaxes: 7,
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
const taxXmlidSet = new Set(taxXmlids);
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const child of tax.childrenTaxXmlids) {
    if (!taxXmlidSet.has(child)) {
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
    }
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

// The template declares code_digits '6' (template_bo.py:13) and every BO code
// is at most that width, so Odoo's padding appends trailing zeros.
const templateBo = await readText('models/template_bo.py');
if (!/['"]code_digits['"]:\s*['"]6['"]/.test(templateBo)) {
  throw new Error("template_bo.py no longer declares code_digits '6'");
}
for (const account of accounts) {
  if (account.code.length > 6) {
    throw new Error(`account ${account.xmlid} code ${account.code} exceeds 6 characters`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_bo',
    template: 'bo',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-bo.csv',
      'data/template/account.tax.group-bo.csv',
      'data/template/account.tax-bo.csv',
      'data/template/account.fiscal.position-bo.csv',
      'models/template_bo.py',
    ],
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
