/**
 * One-off generator for the Greek (l10n_gr) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_gr template sources
 * and emits lib/bundle.json:
 *
 *   bun run packages/addon-l10n-gr/generate/bundle.ts
 *
 * Set ODOO_OLD_DIR when the pinned checkout is not at <repo>/../odoo-old.
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, booleans go through ast.literal_eval, char values are stripped and
 * '@'-suffixed columns are translations. The CSV reader keeps duplicate header
 * names; the tax CSV declares `active` twice and Odoo's DictReader keeps the
 * LAST one, so the effective value comes from the second column and the first
 * is carried separately as activeFirstColumn for auditability.
 *
 * Every count is asserted; drift fails loudly.
 */
import { resolve } from 'node:path';

import { cell, columnIndexes, parseCsvTable, type CsvTable } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR
  ? resolve(process.env.ODOO_OLD_DIR)
  : resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_gr');
const outFile = resolve(generatorDir, '../lib/bundle.json');
const ODOO_COMMIT = '67611077d3ee';

async function readTable(relPath: string): Promise<CsvTable> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return parseCsvTable(text);
}

/** Odoo DictReader view of a row: later duplicate header names win. */
function dictRow(table: CsvTable, row: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  table.header.forEach((name, index) => {
    out[name] = row[index] ?? '';
  });
  return out;
}

function nth(table: CsvTable, row: readonly string[], name: string, occurrence: number): string {
  const indexes = columnIndexes(table, name);
  return cell(row, indexes[occurrence] ?? -1);
}

// --- account.account -------------------------------------------------------
const accountTable = await readTable('data/template/account.account-gr.csv');
const accounts = accountTable.rows.map((row) => {
  const r = dictRow(accountTable, row);
  return {
    xmlid: r['id'] ?? '',
    name: translated(r['name'] ?? '', r['name@el'] ?? '', 'el'),
    code: r['code'] ?? '',
    accountType: r['account_type'] ?? '',
    reconcile: boolOf(r['reconcile'] ?? ''),
    nonTrade: boolOf(r['non_trade'] ?? ''),
    tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  };
});

// --- account.tax.group -----------------------------------------------------
const groupTable = await readTable('data/template/account.tax.group-gr.csv');
const taxGroups = groupTable.rows.map((row) => {
  const r = dictRow(groupTable, row);
  return {
    xmlid: r['id'] ?? '',
    name: translated(r['name'] ?? '', r['name@el'] ?? '', 'el'),
    countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'GR',
  };
});

// --- account.fiscal.position ----------------------------------------------
const fpTable = await readTable('data/template/account.fiscal.position-gr.csv');
const fiscalPositions = fpTable.rows.map((row) => {
  const r = dictRow(fpTable, row);
  return {
    xmlid: r['id'] ?? '',
    sequence: r['sequence'] ? Number(r['sequence']) : 0,
    name: translated(r['name'] ?? '', r['name@el'] ?? '', 'el'),
    autoApply: boolOf(r['auto_apply'] ?? '', false) ?? false,
    vatRequired: boolOf(r['vat_required'] ?? '', false) ?? false,
    active: boolOf(r['active'] ?? '', true) ?? true,
    countryCode: countryCodeOf(r['country_id'] ?? ''),
    countryGroupXmlid: r['country_group_id'] || null,
    zipFrom: r['zip_from'] || null,
    zipTo: r['zip_to'] || null,
  };
});

// --- account.tax -----------------------------------------------------------
const taxTable = await readTable('data/template/account.tax-gr.csv');

interface TaxDraft {
  top: Record<string, string>;
  firstActive: string;
  lastActive: string;
  repartition: Record<string, string>[];
}

function parseTaxes(): Map<string, TaxDraft> {
  const taxes = new Map<string, TaxDraft>();
  let lastId = '';
  for (const row of taxTable.rows) {
    const id = cell(row, taxTable.header.indexOf('id'));
    if (id) {
      lastId = id;
      if (!taxes.has(id)) {
        taxes.set(id, {
          top: {},
          firstActive: nth(taxTable, row, 'active', 0),
          lastActive: nth(taxTable, row, 'active', 1),
          repartition: [],
        });
      }
      const draft = taxes.get(id);
      if (draft) {
        for (const [key, value] of Object.entries(dictRow(taxTable, row))) {
          if (key === 'id' || !value || key.includes('/')) continue;
          draft.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const draft = taxes.get(lastId);
    if (!draft) continue;
    const createdPaths = new Set<string>();
    taxTable.header.forEach((key, index) => {
      const value = row[index] ?? '';
      if (!key.includes('/') || !value) return;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        draft.repartition.push({});
      }
      const line = draft.repartition[draft.repartition.length - 1];
      if (line) line[fname] = value;
    });
  }
  return taxes;
}

const taxDrafts = parseTaxes();
const taxes = [...taxDrafts.entries()].map(([xmlid, draft]) => {
  const t = draft.top;
  return {
    xmlid,
    name: translated(t['name'] ?? '', t['name@el'] ?? '', 'el'),
    description: t['description']
      ? translated(t['description'], t['description@el'] ?? '', 'el')
      : null,
    invoiceLabel: t['invoice_label'] ? translated(t['invoice_label'], '', 'el') : null,
    taxScope: t['tax_scope'] || null,
    // Odoo's DictReader keeps the second `active` column; empty means the ORM default true.
    active: boolOf(draft.lastActive, true) ?? true,
    activeFirstColumn: boolOf(draft.firstActive, true) ?? true,
    amount: t['amount'] || null,
    amountType: t['amount_type'] || 'percent',
    typeTaxUse: t['type_tax_use'] ?? '',
    taxGroupXmlid: t['tax_group_id'] || null,
    sequence: t['sequence'] ? Number(t['sequence']) : 1,
    fiscalPositionXmlids: splitList(t['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(t['original_tax_ids'] ?? '', ','),
    invoiceLegalNotes: t['invoice_legal_notes']
      ? translated(t['invoice_legal_notes'], '', 'el')
      : null,
    repartitionLines: draft.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

// --- consistency and counts ------------------------------------------------
const taxXmlids = new Set(taxes.map((tax) => tax.xmlid));
const groupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const fpXmlids = new Set(fiscalPositions.map((fp) => fp.xmlid));
const accountXmlids = new Set(accounts.map((account) => account.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
if (taxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');

const repartitionLines = taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0);
const distinctTagNames = [
  ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
].sort();
const counts = {
  accountRows: accounts.length,
  accountTagLinks: accounts.reduce((sum, account) => sum + account.tagXmlids.length, 0),
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines,
  tagNames: distinctTagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  inactiveTaxes: taxes.filter((tax) => !tax.active).length,
  inactiveByFirstColumn: taxes.filter((tax) => !tax.activeFirstColumn).length,
};
const expected: Record<keyof typeof counts, number> = {
  accountRows: 455,
  accountTagLinks: 0,
  taxGroups: 8,
  fiscalPositions: 5,
  taxes: 70,
  percentTaxes: 70,
  groupTaxes: 0,
  repartitionLines: 316,
  tagNames: 39,
  fiscalPositionLinks: 98,
  originalTaxLinks: 77,
  inactiveTaxes: 58,
  inactiveByFirstColumn: 58,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (expected[key] >= 0 && counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_gr',
    template: 'gr',
    odooCommit: ODOO_COMMIT,
    sources: [
      'data/template/account.account-gr.csv',
      'data/template/account.tax.group-gr.csv',
      'data/template/account.fiscal.position-gr.csv',
      'data/template/account.tax-gr.csv',
      'models/template_gr.py',
    ],
    reportXml: 'data/account_tax_report_data.xml (see report-bundle.json)',
  },
  counts,
  distinctTagNames,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
