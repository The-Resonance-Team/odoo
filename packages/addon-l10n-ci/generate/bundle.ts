/**
 * One-off generator for the Ivory Coast (l10n_ci) tax deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ci template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-ci/generate/index.ts
 *
 * ODOO_CI_DIR overrides the addon directory (default: an odoo-old checkout
 * next to the repository, ../odoo-old/addons/l10n_ci).
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ci/data/template/account.tax.group-ci.csv
 *   addons/l10n_ci/data/template/account.tax.group-ci_syscebnl.csv
 *   addons/l10n_ci/data/template/account.tax-ci.csv
 *   addons/l10n_ci/data/template/account.tax-ci_syscebnl.csv
 *   addons/l10n_ci/data/template/account.fiscal.position-ci.csv
 *   addons/l10n_ci/data/template/account.fiscal.position-ci_syscebnl.csv
 *   addons/l10n_ci/models/template_ci.py (company fiscal country)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, so Odoo's field defaults apply. The bundle records the applied
 * value, never re-implemented by a consumer: amount_type 'percent', amount
 * 0.0, type_tax_use 'sale', factor_percent 100 and fiscal-position sequence 0.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated, type TranslatedText } from './values';

/** One chart's raw template rows: tax groups, positions and taxes. */
export interface GeneratedChart {
  readonly code: string;
  readonly taxGroups: readonly GeneratedTaxGroup[];
  readonly fiscalPositions: readonly GeneratedFiscalPosition[];
  readonly taxes: readonly GeneratedTax[];
}

export interface GeneratedTaxGroup {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly countryCode: string;
}

export interface GeneratedFiscalPosition {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface GeneratedTax {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly description: TranslatedText | null;
  readonly invoiceLabel: TranslatedText | null;
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly GeneratedRepartition[];
}

export interface GeneratedRepartition {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
}

interface ParsedTax {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/** Odoo's continuation-row grouping: a row with an id starts a new record. */
function parseTaxCsv(rows: readonly Record<string, string>[]): Map<string, ParsedTax> {
  const result = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!result.has(lastId)) result.set(lastId, { top: {}, repartition: [] });
      const record = result.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    const record = lastId ? result.get(lastId) : undefined;
    if (!record) continue;
    const seenPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!seenPaths.has(path)) {
        seenPaths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return result;
}

function translatedPair(row: Record<string, string>, field: string): TranslatedText | null {
  const english = row[field] ?? '';
  const french = row[`${field}@fr`] ?? '';
  return english || french ? translated(english, french) : null;
}

async function readText(addonDir: string, relative: string): Promise<string> {
  return Bun.file(resolve(addonDir, relative)).text();
}

async function readCsv(addonDir: string, relative: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(addonDir, relative)));
}

async function fiscalCountry(addonDir: string): Promise<string> {
  const source = await readText(addonDir, 'models/template_ci.py');
  const match = /'account_fiscal_country_id': 'base\.([a-z]{2})'/.exec(source);
  if (!match) throw new Error('template_ci.py sets no account_fiscal_country_id');
  return (match[1] as string).toUpperCase();
}

function taxRows(rows: readonly Record<string, string>[]): GeneratedTax[] {
  const parsed = parseTaxCsv(rows);
  return rows
    .filter((row) => row['id'])
    .map((row) => {
      const xmlid = row['id'] as string;
      const record = parsed.get(xmlid);
      if (!record) throw new Error(`internal: missing parsed tax ${xmlid}`);
      const top = record.top;
      return {
        xmlid,
        name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
        description: translatedPair(top, 'description'),
        invoiceLabel: translatedPair(top, 'invoice_label'),
        amount: top['amount'] || '0.0',
        amountType: top['amount_type'] || 'percent',
        typeTaxUse: top['type_tax_use'] || 'sale',
        taxGroupXmlid: top['tax_group_id'] || null,
        fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
        originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
        repartitionLines: record.repartition.map((line) => ({
          repartitionType: line['repartition_type'] ?? '',
          documentType: line['document_type'] ?? '',
          factorPercent: line['factor_percent'] || '100',
          accountXmlid: line['account_id'] || null,
          tagNames: splitList(line['tag_ids'] ?? '', '||'),
        })),
      };
    });
}

function taxGroups(
  rows: readonly Record<string, string>[],
  countryCode: string,
): GeneratedTaxGroup[] {
  return rows.map((row) => ({
    xmlid: row['id'] as string,
    name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
    countryCode,
  }));
}

function fiscalPositions(rows: readonly Record<string, string>[]): GeneratedFiscalPosition[] {
  return rows.map((row) => ({
    xmlid: row['id'] as string,
    sequence: Number(row['sequence'] || '0'),
    name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
    autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
    vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
    countryCode: countryCodeOf(row['country_id'] ?? ''),
    countryGroupXmlid: row['country_group_id'] || null,
  }));
}

/** Read the six CI template CSVs and return both charts in source order. */
export async function generateBundle(addonDir: string, outFile: string): Promise<void> {
  const countryCode = await fiscalCountry(addonDir);
  const charts: GeneratedChart[] = await Promise.all(
    (
      [
        ['ci', ''],
        ['ci_syscebnl', '_syscebnl'],
      ] as const
    ).map(async ([code, suffix]) => {
      const [groupRows, positionRows, taxCsvRows] = await Promise.all([
        readCsv(addonDir, `data/template/account.tax.group-ci${suffix}.csv`),
        readCsv(addonDir, `data/template/account.fiscal.position-ci${suffix}.csv`),
        readCsv(addonDir, `data/template/account.tax-ci${suffix}.csv`),
      ]);
      return {
        code,
        taxGroups: taxGroups(groupRows, countryCode),
        fiscalPositions: fiscalPositions(positionRows),
        taxes: taxRows(taxCsvRows),
      };
    }),
  );
  const tagNames = [
    ...new Set(
      charts.flatMap((chart) =>
        chart.taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
      ),
    ),
  ];
  const bundle = {
    provenance: {
      addon: 'l10n_ci',
      odooCommit: '67611077d3ee',
      sourceFiles: [
        'data/template/account.tax.group-ci.csv',
        'data/template/account.tax.group-ci_syscebnl.csv',
        'data/template/account.tax-ci.csv',
        'data/template/account.tax-ci_syscebnl.csv',
        'data/template/account.fiscal.position-ci.csv',
        'data/template/account.fiscal.position-ci_syscebnl.csv',
        'models/template_ci.py',
        'models/template_ci_syscebnl.py',
      ],
    },
    charts,
    tagNames,
  };
  assertCensus(charts, tagNames);
  await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
}

/** Fail loudly when the pinned source drifts from the committed census. */
function assertCensus(charts: readonly GeneratedChart[], tagNames: readonly string[]): void {
  const expected = [
    { code: 'ci', taxGroups: 3, fiscalPositions: 2, taxes: 13, repartitionLines: 60 },
    { code: 'ci_syscebnl', taxGroups: 3, fiscalPositions: 2, taxes: 13, repartitionLines: 60 },
  ] as const;
  if (charts.length !== expected.length) {
    throw new Error(`expected ${expected.length} charts, got ${charts.length}`);
  }
  expected.forEach((want, index) => {
    const chart = charts[index] as GeneratedChart;
    const got = {
      code: chart.code,
      taxGroups: chart.taxGroups.length,
      fiscalPositions: chart.fiscalPositions.length,
      taxes: chart.taxes.length,
      repartitionLines: chart.taxes.reduce((total, tax) => total + tax.repartitionLines.length, 0),
    };
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      throw new Error(
        `chart census drift: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`,
      );
    }
  });
  if (tagNames.length !== 16) {
    throw new Error(`expected 16 distinct tag names, got ${tagNames.length}`);
  }
}
