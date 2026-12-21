/**
 * One-off generator for the Mongolia (l10n_mn) chart/tax bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_mn template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_MN_DIR=/path/to/odoo-old/addons/l10n_mn bun run packages/addon-l10n-mn/generate/bundle.ts
 *   bun fmt packages/addon-l10n-mn
 *
 * Provenance (odoo-old @67611077d3ee, addons/l10n_mn):
 *   data/template/account.account-mn.csv
 *   data/template/account.tax.group-mn.csv
 *   data/template/account.fiscal.position-mn.csv
 *   data/template/account.tax-mn.csv
 *   data/account.account.tag.csv
 *   demo/demo_company.xml (field values only)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): empty values are skipped and a
 * repeated 'field/subfield' key on one row opens a new sub-record. Bundle
 * xmlids are module-local (Odoo's l10n_mn.<xmlid> without the prefix), except
 * references to other modules (base.mn, base.state_mn_35) which stay full.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { odooMnDir } from './paths';
import { boolOf, countryCodeOf, splitList, translated } from './values';
import { parseXml } from './xml';

const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(odooMnDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** Odoo's _parse_csv sub-record grouping for the tax repartition lines. */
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

const accountRows = await readCsv('data/template/account.account-mn.csv');
const groupRows = await readCsv('data/template/account.tax.group-mn.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-mn.csv');
const taxRows = await readCsv('data/template/account.tax-mn.csv');
const tagRows = await readCsv('data/account.account.tag.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  code: r['code'] ?? '',
  name: translated(r['name'] ?? '', r['name@mn'] ?? ''),
  accountType: r['account_type'] ?? '',
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@mn'] ?? ''),
  sequence: Number(r['sequence'] ?? '0'),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@mn'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  sequence: Number(r['sequence'] ?? '0'),
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error('internal: missing parsed record for ' + xmlid);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', ''),
    amount: top['amount'] ?? null,
    sequence: Number(top['sequence'] ?? '0'),
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    description: top['description']
      ? translated(top['description'], top['description@mn'] ?? '')
      : null,
    invoiceLabel: top['invoice_label'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    priceIncludeOverride: top['price_include_override'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxIds: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      documentType: line['document_type'] ?? '',
      accountXmlid: line['account_id'] || null,
      factorPercent: line['factor_percent'] ?? '100',
    })),
  };
});

const accountTags = tagRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@mn'] ?? ''),
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const demoSrc = await readText('demo/demo_company.xml');
const demoDoc = parseXml(demoSrc);
const demoRoot = demoDoc.children.find((c) => c.tag === 'odoo') ?? demoDoc;
const recordId = (node: { attrs: Readonly<Record<string, string>> }, model: string): string =>
  node.attrs['model'] === model ? (node.attrs['id'] ?? '') : '';
const partnerRec = demoRoot.children.filter((n) => recordId(n, 'res.partner') !== '')[0];
const companyRec = demoRoot.children.filter((n) => recordId(n, 'res.company') !== '')[0];
const fieldMap = (node: {
  children: readonly { tag: string; attrs: Readonly<Record<string, string>>; text: string }[];
}): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const field of node.children) {
    if (field.tag !== 'field') continue;
    const name = field.attrs['name'] ?? '';
    out[name] = field.attrs['ref'] ?? field.text.trim();
  }
  return out;
};
const partner = partnerRec ? fieldMap(partnerRec) : {};
const company = companyRec ? fieldMap(companyRec) : {};
const demo = {
  partner: {
    xmlid: partnerRec?.attrs['id'] ?? '',
    name: partner['name'] ?? '',
    vat: partner['vat'] ?? '',
    street: partner['street'] ?? '',
    city: partner['city'] ?? '',
    countryCode: countryCodeOf(partner['country_id'] ?? ''),
    stateXmlid: partner['state_id'] || null,
    zip: partner['zip'] ?? '',
    phone: partner['phone'] ?? '',
    email: partner['email'] ?? '',
    website: partner['website'] ?? '',
  },
  company: { xmlid: companyRec?.attrs['id'] ?? '', name: company['name'] ?? '' },
};

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  taxTagNames: taxes.reduce(
    (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  accountTags: accountTags.length,
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 304,
  taxGroups: 6,
  fiscalPositions: 4,
  taxes: 41,
  percentTaxes: 41,
  repartitionLines: 164,
  taxTagNames: 120,
  fiscalPositionLinks: 41,
  accountTags: 36,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error('count drift: ' + key + ' = ' + counts[key] + ', expected ' + expected[key]);
  }
}

const knownAccounts = new Set(accounts.map((a) => a.xmlid));
const knownTaxes = new Set(taxes.map((t) => t.xmlid));
const knownGroups = new Set(taxGroups.map((g) => g.xmlid));
const knownFps = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid))
    throw new Error('unknown tax group ' + tax.taxGroupXmlid);
  for (const fp of tax.fiscalPositionXmlids)
    if (!knownFps.has(fp)) throw new Error('unknown fiscal position ' + fp);
  for (const original of tax.originalTaxIds)
    if (!knownTaxes.has(original)) throw new Error('unknown original tax ' + original);
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccounts.has(line.accountXmlid))
      throw new Error('unknown account ' + line.accountXmlid);
  }
}

const bundle = {
  provenance: {
    odooCommit: '67611077d3ee',
    source: 'addons/l10n_mn',
    files: [
      'data/template/account.account-mn.csv',
      'data/template/account.tax.group-mn.csv',
      'data/template/account.fiscal.position-mn.csv',
      'data/template/account.tax-mn.csv',
      'data/account.account.tag.csv',
      'demo/demo_company.xml',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  accountTags,
  demo,
};

await Bun.write(outFile, JSON.stringify(bundle, null, 2) + '\n');
console.warn('wrote ' + outFile + ' ' + JSON.stringify(counts));
