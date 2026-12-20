/**
 * One-off generator for the Hungary (l10n_hu) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_hu template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-hu/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_hu/data/template/account.tax-hu.csv
 *   addons/l10n_hu/data/template/account.tax.group-hu.csv
 *   addons/l10n_hu/data/template/account.fiscal.position-hu.csv
 *   addons/l10n_hu/data/template/account.account-hu.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): a row with an `id` starts a
 * record; following rows without an `id` are continuations that append one
 * repartition_line_ids entry each. Empty values are skipped. Tax tags split
 * on TAX_TAG_DELIMITER '||'; a repartition line may carry several.
 *
 * account_tax_report_data.xml is parsed by generate/report.ts, not here: it
 * contains no account.account.tag records, only account.report rows.
 *
 * After generating, run `bun fmt packages/addon-l10n-hu`: the emitted JSON is
 * checked by the repository formatter.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_hu');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const file = Bun.file(resolve(l10nDir, relPath));
  const text = await file.text();
  return toObjects(parseCsv(text));
}

const TAX_TAG_DELIMITER = '||';

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  // 'base.hu' -> 'HU' (ISO code as stored in res.country.code); empty -> null
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

function translated(base: string, hu: string): { en_US?: string; hu_HU?: string } {
  const out: { en_US?: string; hu_HU?: string } = {};
  if (base) out.en_US = base;
  if (hu) out.hu_HU = hu;
  return out;
}

function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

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

const taxRows = await readCsv('data/template/account.tax-hu.csv');
const groupRows = await readCsv('data/template/account.tax.group-hu.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-hu.csv');
const accountRows = await readCsv('data/template/account.account-hu.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const amountType = top['amount_type'] ?? '';
  const isGroup = amountType === 'group';
  return {
    xmlid,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    name: translated(top['name'] ?? '', top['name@hu'] ?? ''),
    description:
      top['description'] || top['description@hu']
        ? translated(top['description'] ?? '', top['description@hu'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@hu']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@hu'] ?? '')
        : null,
    taxScope: top['tax_scope'] || null,
    // Group taxes carry no amount (Odoo default 0.0 applies); percent taxes
    // keep the exact CSV decimal text.
    amount: isGroup ? null : (top['amount'] ?? null),
    amountType,
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    invoiceLegalNotes: top['invoice_legal_notes'] || null,
    // The HU tax CSV has no include_base_amount column: Odoo default false.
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
  name: translated(r['name'] ?? '', r['name@hu'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'HU',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@hu'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  code: r['code'] ?? '',
  name: translated(r['name'] ?? '', r['name@hu'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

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
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 390,
  taxGroups: 5,
  fiscalPositions: 5,
  taxes: 48,
  percentTaxes: 48,
  groupTaxes: 0,
  repartitionLines: 220,
  tagNames: 38,
  alternativeLinks: 34,
  fiscalPositionLinks: 59,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
for (const tax of taxes) {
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
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_hu',
    template: 'hu',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-hu.csv',
      'data/template/account.tax.group-hu.csv',
      'data/template/account.fiscal.position-hu.csv',
      'data/template/account.account-hu.csv',
    ],
    reportXml: 'data/account_tax_report_data.xml (parsed by generate/report.ts)',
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
