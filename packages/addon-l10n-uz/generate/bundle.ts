/**
 * One-off generator for the Uzbekistan (l10n_uz) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_uz sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-uz/generate/bundle.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to the repository root. Provenance:
 *   addons/l10n_uz/data/template/account.account-uz.csv
 *   addons/l10n_uz/data/template/account.tax-uz.csv
 *   addons/l10n_uz/data/template/account.tax.group-uz.csv
 *   addons/l10n_uz/data/account.account.tag.csv
 *
 * After generating, format the emitted JSON with `bun fmt` (short arrays are
 * collapsed onto one line, exactly like the committed bundle).
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): quoted RFC4180 fields,
 * empty values skipped, continuation rows without an id belonging to the last
 * id, and slash-separated keys (repartition_line_ids/document_type) feeding an
 * ordered one2many list. The generator asserts every expected count and fails
 * loudly on drift.
 */
import { resolve } from 'node:path';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_uz');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

/** Minimal RFC4180 CSV parser (quote-aware; the l10n_uz data has no embedded newlines). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  while (i < text.length) {
    const c = text[i] as string;
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === ',') {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (c === '\r') {
      i += 1;
      continue;
    }
    if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function toObjects(rows: string[][]): Record<string, string>[] {
  const header = rows[0] as string[];
  return rows.slice(1).map((r) => {
    const o: Record<string, string> = {};
    header.forEach((h, idx) => {
      o[h] = r[idx] ?? '';
    });
    return o;
  });
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

type Translated = Record<string, string>;

/** Translation columns are `field@<lang code>`; Odoo's codes here are uz and ru. */
function translated(base: string, uz: string, ru: string): Translated {
  const out: Translated = {};
  if (base) out.en_US = base;
  if (uz) out.uz = uz;
  if (ru) out.ru = ru;
  return out;
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string {
  const code = xmlid.split('.').pop() ?? '';
  return code.toUpperCase();
}

function splitList(value: string): string[] {
  return value === '' ? [] : value.split(',');
}

const accountRows = await readCsv('data/template/account.account-uz.csv');
const groupRows = await readCsv('data/template/account.tax.group-uz.csv');
const taxRows = await readCsv('data/template/account.tax-uz.csv');
const tagRows = await readCsv('data/account.account.tag.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] as string,
  name: translated(r['name'] as string, r['name@uz'] as string, r['name@ru'] as string),
  accountType: r['account_type'] as string,
  tagXmlids: splitList(r['tag_ids'] as string),
  nonTrade: boolOf(r['non_trade'] as string),
}));

const taxGroups = groupRows.map((r) => {
  if (r['tax_advance_account_id']) {
    throw new Error('unexpected tax_advance_account_id: ' + r['id']);
  }
  return {
    xmlid: r['id'] as string,
    name: translated(r['name'] as string, r['name@uz'] as string, r['name@ru'] as string),
    countryCode: countryCodeOf(r['country_id'] as string),
  };
});

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxRows(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      parsed.set(lastId, { top: {}, repartition: [] });
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        const rec = parsed.get(lastId);
        if (rec) rec.top[key] = value;
      }
    }
    if (!lastId) continue;
    const rec = parsed.get(lastId);
    if (!rec) continue;
    let created = false;
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const fname = key.slice(slash + 1);
      if (!created) {
        rec.repartition.push({});
        created = true;
      }
      const line = rec.repartition[rec.repartition.length - 1];
      if (line) line[fname] = value;
    }
  }
  return parsed;
}

const parsedTaxes = parseTaxRows(taxRows);
const taxes = taxRows
  .filter((r) => r['id'])
  .map((r) => {
    const xmlid = r['id'] as string;
    const parsed = parsedTaxes.get(xmlid) as ParsedTax;
    const top = parsed.top;
    const invoiceLabel = translated(
      top['invoice_label'] ?? '',
      top['invoice_label@uz'] ?? '',
      top['invoice_label@ru'] ?? '',
    );
    return {
      xmlid,
      name: translated(top['name'] ?? '', top['name@uz'] ?? '', top['name@ru'] ?? ''),
      invoiceLabel: Object.keys(invoiceLabel).length > 0 ? invoiceLabel : null,
      typeTaxUse: top['type_tax_use'] ?? '',
      amountType: top['amount_type'] ?? 'percent',
      amount: top['amount'] || null,
      taxGroupXmlid: top['tax_group_id'] || null,
      repartitionLines: parsed.repartition.map((line) => ({
        documentType: line['document_type'] ?? '',
        factorPercent: line['factor_percent'] ?? '',
        repartitionType: line['repartition_type'] ?? '',
        accountXmlid: line['account_id'] || null,
      })),
    };
  });

const tags = tagRows.map((r) => ({
  // The tag CSV is loaded in the l10n_uz module, so its bare id becomes this
  // xmlid; the account CSV already references it with the module prefix.
  xmlid: 'l10n_uz.' + (r['id'] as string),
  name: translated(r['name'] as string, r['name@uz'] as string, r['name@ru'] as string),
  applicability: r['applicability'] as string,
  countryCode: countryCodeOf(r['country_id/id'] as string),
}));

const counts = {
  accountRows: accounts.length,
  distinctAccountCodes: new Set(accounts.map((a) => a.code)).size,
  accountTypes: new Set(accounts.map((a) => a.accountType)).size,
  accountTagLinks: accounts.reduce((n, a) => n + a.tagXmlids.length, 0),
  tagsReferenced: new Set(accounts.flatMap((a) => a.tagXmlids)).size,
  nonTradeAccounts: accounts.filter((a) => a.nonTrade === true).length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  saleTaxes: taxes.filter((t) => t.typeTaxUse === 'sale').length,
  purchaseTaxes: taxes.filter((t) => t.typeTaxUse === 'purchase').length,
  tags: tags.length,
};

const expected: Record<string, number> = {
  accountRows: 274,
  distinctAccountCodes: 274,
  accountTypes: 15,
  accountTagLinks: 258,
  tagsReferenced: 63,
  nonTradeAccounts: 2,
  taxGroups: 3,
  taxes: 4,
  repartitionLines: 16,
  saleTaxes: 3,
  purchaseTaxes: 1,
  tags: 91,
};
for (const [key, value] of Object.entries(expected)) {
  const actual = counts[key as keyof typeof counts];
  if (actual !== value) throw new Error(`count ${key}: expected ${value}, got ${actual}`);
}

const bundle = {
  provenance: {
    addon: 'l10n_uz',
    odooCommit: '67611077d3ee',
    sources: [
      'addons/l10n_uz/data/template/account.account-uz.csv',
      'addons/l10n_uz/data/template/account.tax-uz.csv',
      'addons/l10n_uz/data/template/account.tax.group-uz.csv',
      'addons/l10n_uz/data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
  tags,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
