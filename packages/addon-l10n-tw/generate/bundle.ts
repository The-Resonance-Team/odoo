/**
 * One-off generator for the Taiwan (l10n_tw) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_tw data sources and
 * emits lib/bundle.json. Run from the repository root, passing the Odoo
 * checkout root when it is not a sibling ../odoo-old:
 *
 *   bun run packages/addon-l10n-tw/generate/bundle.ts /path/to/odoo-old
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_tw/data/template/account.account-tw.csv
 *   addons/l10n_tw/data/template/account.tax-tw.csv
 *   addons/l10n_tw/data/template/account.tax.group-tw.csv
 *   addons/l10n_tw/data/template/account.fiscal.position-tw.csv
 *   addons/l10n_tw/data/res.city.csv
 *   addons/l10n_tw/data/res_country_data.xml
 *   addons/l10n_tw/data/res_currency_data.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1352-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one repartition_line_ids entry each. Empty values are skipped. Tax
 * tags split on TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The generator asserts every expected count and reference and fails loudly
 * on drift. Run `bun fmt` afterwards: the repository formatter collapses the
 * short JSON arrays the generator writes.
 */
import { parseCsv, toObjects } from './csv';
import { LIB_DIR, ODOO_COMMIT, readL10n } from './source';
import { boolOf, countryCodeOf, splitList, translated } from './values';
import { parseXml } from './xml';

const TAX_TAG_DELIMITER = '||';

interface ParsedTax {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/** The _parse_csv algorithm, limited to the columns l10n_tw uses. */
function parseTaxCsv(rows: readonly Record<string, string>[]): Map<string, ParsedTax> {
  const records = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!records.has(lastId)) records.set(lastId, { top: {}, repartition: [] });
      const record = records.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    const record = lastId ? records.get(lastId) : undefined;
    if (!record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const pathStr = key.slice(0, key.indexOf('/'));
      const fieldName = key.slice(key.indexOf('/') + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[fieldName] = value;
    }
  }
  return records;
}

/** Read one small XML data file as record id -> field name -> raw value. */
function xmlRecordFields(text: string): Map<string, Record<string, string>> {
  const records = new Map<string, Record<string, string>>();
  const visit = (node: ReturnType<typeof parseXml>): void => {
    if (node.tag === 'record') {
      const id = node.attrs['id'] ?? '';
      const fields: Record<string, string> = {};
      for (const field of node.children) {
        if (field.tag !== 'field') continue;
        const name = field.attrs['name'] ?? '';
        fields[name] = field.attrs['eval'] ?? field.text;
      }
      records.set(id, fields);
      return;
    }
    for (const child of node.children) visit(child);
  };
  visit(parseXml(text));
  return records;
}

function assertEqual(actual: number, expected: number, what: string): void {
  if (actual !== expected)
    throw new Error(`count drift: ${what} = ${actual}, expected ${expected}`);
}

// --- Chart data ------------------------------------------------------------
const accountRows = toObjects(parseCsv(await readL10n('data/template/account.account-tw.csv')));
const taxRows = toObjects(parseCsv(await readL10n('data/template/account.tax-tw.csv')));
const groupRows = toObjects(parseCsv(await readL10n('data/template/account.tax.group-tw.csv')));
const positionRows = toObjects(
  parseCsv(await readL10n('data/template/account.fiscal.position-tw.csv')),
);
const cityRows = toObjects(parseCsv(await readL10n('data/res.city.csv')));
const countryFields =
  xmlRecordFields(await readL10n('data/res_country_data.xml')).get('base.tw') ?? {};
const currencyFields =
  xmlRecordFields(await readL10n('data/res_currency_data.xml')).get('base.TWD') ?? {};

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] ?? '',
  code: row['code'] ?? '',
  name: translated(row['name'] ?? '', row['name@zh_TW'] ?? ''),
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  // Three rows carry the literal 'False' for an empty many2many; it is empty.
  tagXmlids: splitList(row['tag_ids'] ?? '', TAX_TAG_DELIMITER).filter((tag) => tag !== 'False'),
}));

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] ?? '',
  name: translated(row['name'] ?? '', row['name@zh_TW'] ?? ''),
  countryCode: countryCodeOf(row['country_id:id'] ?? row['country_id'] ?? ''),
}));

const fiscalPositions = positionRows.map((row) => ({
  xmlid: row['id'] ?? '',
  sequence: Number(row['sequence'] ?? '0'),
  name: translated(row['name'] ?? '', row['name@zh_TW'] ?? ''),
  autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(row['country_id:id'] ?? row['country_id'] ?? ''),
}));

const taxes = taxXmlids.map((xmlid) => {
  const parsed = parsedTaxes.get(xmlid);
  if (!parsed) throw new Error(`internal: missing parsed tax ${xmlid}`);
  const top = parsed.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@zh_TW'] ?? ''),
    sequence: top['sequence'] || null,
    description:
      top['description'] || top['description@zh_TW']
        ? translated(top['description'] ?? '', top['description@zh_TW'] ?? '')
        : null,
    invoiceLabel: top['invoice_label'] || null,
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    amountType: top['amount_type'] ?? '',
    // Exact CSV decimal text; every TW tax is a percent tax, none is a group.
    amount: top['amount'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    isWithholdingTax: boolOf(top['is_withholding_tax'] ?? '') ?? false,
    active: boolOf(top['active'] ?? '') ?? true,
    countryCode: countryCodeOf(top['country_id'] ?? ''),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: parsed.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] || '100',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const tag of line.tagNames) {
      if (seenTags.has(tag)) continue;
      seenTags.add(tag);
      tagNames.push(tag);
    }
  }
}

const cities = cityRows.map((row) => ({
  // res.city ids are bare in the CSV; the module prefixes them at load.
  xmlid: `l10n_tw.${row['id'] ?? ''}`,
  name: row['name'] ?? '',
  zipcode: row['zipcode'] ?? '',
  stateXmlid: row['state_id/id'] || null,
}));

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  filiationLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  cities: cities.length,
};

// Counts independently read from the pinned source files.
assertEqual(counts.accountRows, 135, 'accountRows');
assertEqual(counts.taxGroups, 19, 'taxGroups');
assertEqual(counts.fiscalPositions, 8, 'fiscalPositions');
assertEqual(counts.taxes, 68, 'taxes');
assertEqual(counts.repartitionLines, 290, 'repartitionLines');
assertEqual(counts.tagNames, 68, 'tagNames');
assertEqual(counts.cities, 371, 'cities');

// Every reference must resolve inside the bundle.
const accountXmlids = new Set(accounts.map((row) => row.xmlid));
const groupXmlids = new Set(taxGroups.map((row) => row.xmlid));
const positionXmlids = new Set(fiscalPositions.map((row) => row.xmlid));
const taxXmlidSet = new Set(taxXmlids);
for (const tax of taxes) {
  if (tax.amountType !== 'percent') throw new Error(`unexpected amount_type: ${tax.xmlid}`);
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(position)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundleData = {
  provenance: {
    module: 'l10n_tw',
    odooCommit: ODOO_COMMIT,
    sources: [
      'data/template/account.account-tw.csv',
      'data/template/account.tax-tw.csv',
      'data/template/account.tax.group-tw.csv',
      'data/template/account.fiscal.position-tw.csv',
      'data/res.city.csv',
      'data/res_country_data.xml',
      'data/res_currency_data.xml',
    ],
  },
  counts,
  settings: {
    country: { enforceCities: countryFields['enforce_cities'] === '1' },
    currency: {
      code: 'TWD',
      active: currencyFields['active'] === 'True',
      position: currencyFields['position'] ?? '',
    },
  },
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
  cities,
};

await Bun.write(`${LIB_DIR}/bundle.json`, `${JSON.stringify(bundleData, null, 2)}\n`);
process.stdout.write(`wrote lib/bundle.json\n${JSON.stringify(counts, null, 2)}\n`);
