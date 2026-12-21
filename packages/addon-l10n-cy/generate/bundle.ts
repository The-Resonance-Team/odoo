/**
 * One-off generator for the Cyprus (l10n_cy) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_cy template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-cy/generate/bundle.ts
 *
 * The pinned checkout is a sibling `odoo-old` of the repository by default;
 * set ODOO_OLD_ROOT to its path when it lives elsewhere.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_cy/data/template/account.tax-cy.csv
 *   addons/l10n_cy/data/template/account.tax.group-cy.csv
 *   addons/l10n_cy/data/template/account.fiscal.position-cy.csv
 *   addons/l10n_cy/data/template/account.account-cy.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Tax tags split on TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOldRoot, 'addons/l10n_cy');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

const TAX_TAG_DELIMITER = '||';

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** The _parse_csv accumulation: id rows start a record, blank-id rows continue it. */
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

const taxRows = await readCsv('data/template/account.tax-cy.csv');
const groupRows = await readCsv('data/template/account.tax.group-cy.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-cy.csv');
const accountRows = await readCsv('data/template/account.account-cy.csv');

const parsedTaxes = parseTaxCsv(taxRows);
// Taxes in CSV order (id rows only).
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const isGroup = top['amount_type'] === 'group';
  return {
    xmlid,
    name: translated(top, 'name'),
    description:
      top['description'] || top['description@el'] || top['description@tr']
        ? translated(top, 'description')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@el'] || top['invoice_label@tr']
        ? translated(top, 'invoice_label')
        : null,
    // Group taxes carry no amount (Odoo default 0.0 applies); percent taxes
    // keep the exact CSV decimal text.
    amount: isGroup ? null : (top['amount'] ?? null),
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    sequence: Number(top['sequence'] ?? '1'),
    active: boolOf(top['active'] ?? '') ?? true,
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    invoiceLegalNotes: top['invoice_legal_notes'] ? translated(top, 'invoice_legal_notes') : null,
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
  xmlid: r['id'] as string,
  name: translated(r, 'name'),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'CY',
  precedingSubtotal: r['preceding_subtotal'] ? translated(r, 'preceding_subtotal') : null,
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r, 'name'),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r, 'name'),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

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

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  filiationLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};
process.stdout.write(`${JSON.stringify(counts, null, 2)}\n`);

const expected: Record<keyof typeof counts, number> = {
  accountRows: 170,
  taxGroups: 5,
  fiscalPositions: 5,
  taxes: 29,
  percentTaxes: 29,
  groupTaxes: 0,
  repartitionLines: 124,
  tagNames: 11,
  filiationLinks: 0,
  alternativeLinks: 48,
  fiscalPositionLinks: 49,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every tax reference and repartition account must resolve inside the bundle.
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
for (const tax of taxes) {
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTaxXmlids.has(child)) {
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
    }
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(alt)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
    }
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_cy',
    template: 'cy',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-cy.csv',
      'data/template/account.tax.group-cy.csv',
      'data/template/account.fiscal.position-cy.csv',
      'data/template/account.account-cy.csv',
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
process.stdout.write(`wrote ${outFile}\n`);
