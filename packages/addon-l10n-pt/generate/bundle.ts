/**
 * One-off generator for the Portugal chart deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_pt template sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-pt/generate/bundle.ts
 *
 * Set ODOO_OLD to the pinned checkout when it is not ../odoo-old next to the
 * repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_pt/data/template/account.account-pt.csv (642 accounts)
 *   addons/l10n_pt/data/template/account.tax.group-pt.csv (10 tax groups)
 *   addons/l10n_pt/data/template/account.tax-pt.csv (43 taxes, 208 repartition lines)
 *   addons/l10n_pt/data/template/account.fiscal.position-pt.csv (4 positions)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped and slash paths group continuation rows into the previous record.
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, intOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_pt');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let current: ParsedTax | null = null;
  for (const row of rows) {
    if (row['id']) {
      current = { top: {}, repartition: [] };
      res.set(row['id'], current);
      for (const [key, value] of Object.entries(row)) {
        if (!value || key === 'id' || key.includes('/')) continue;
        current.top[key] = value;
      }
    }
    if (!current) continue;
    const line: Record<string, string> = {};
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      line[key.slice(key.indexOf('/') + 1)] = value;
    }
    if (Object.keys(line).length > 0) current.repartition.push(line);
  }
  return res;
}

const accountRows = await readCsv('data/template/account.account-pt.csv');
const groupRows = await readCsv('data/template/account.tax.group-pt.csv');
const taxRows = await readCsv('data/template/account.tax-pt.csv');
const positionRows = await readCsv('data/template/account.fiscal.position-pt.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  code: r['code'],
  taxonomyCode: intOf(r['l10n_pt_taxonomy_code'] ?? ''),
  name: translated(r['name'] ?? '', r['name@pt'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@pt'] ?? ''),
  countryXmlid: r['country_id'] || null,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@pt'] ?? ''),
    description:
      top['description'] || top['description@pt']
        ? translated(top['description'] ?? '', top['description@pt'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@pt']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@pt'] ?? '')
        : null,
    sequence: Number(top['sequence'] ?? '1'),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    // Odoo Boolean default True when the column is empty.
    active: boolOf(top['active'] ?? '') ?? true,
    taxScope: top['tax_scope'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      factorPercent: line['factor_percent'] ?? '100',
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const fiscalPositions = positionRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@pt'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryXmlid: r['country_id'] || null,
  countryGroupXmlid: r['country_group_id'] || null,
}));

const counts = {
  accounts: accounts.length,
  accountCodes: new Set(accounts.map((a) => a.code)).size,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  saleTaxes: taxes.filter((t) => t.typeTaxUse === 'sale').length,
  purchaseTaxes: taxes.filter((t) => t.typeTaxUse === 'purchase').length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))).size,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  taxAlternatives: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 642,
  accountCodes: 642,
  taxGroups: 10,
  taxes: 43,
  saleTaxes: 13,
  purchaseTaxes: 30,
  percentTaxes: 43,
  repartitionLines: 208,
  tagNames: 16,
  fiscalPositions: 4,
  fiscalPositionLinks: 62,
  taxAlternatives: 40,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const positionXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const taxXmlidSet = new Set(taxXmlids);
if (taxXmlidSet.size !== taxes.length) throw new Error('duplicate tax xmlid');
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(alt)) throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_pt',
    template: 'pt',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-pt.csv',
      'data/template/account.tax.group-pt.csv',
      'data/template/account.tax-pt.csv',
      'data/template/account.fiscal.position-pt.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
  fiscalPositions,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
