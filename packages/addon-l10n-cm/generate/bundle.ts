/**
 * Generate lib/bundle.json from the pinned Odoo 20 l10n_cm template CSVs.
 *
 * Run from the package directory:
 *   bun generate/bundle.ts /path/to/odoo-old/addons/l10n_cm
 * The generated JSON is committed (after the repository formatter,
 * bun fmt lib/bundle.json) and the package never reads Odoo at runtime.
 */
import { csvRecords, type CsvRecord } from './csv';

/** Pinned Odoo 20 commit the data was transcribed from. */
const ODOO_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';

interface ChartSource {
  readonly code: 'cm' | 'cm_syscebnl';
  readonly suffix: string;
}

const CHARTS: readonly ChartSource[] = [
  { code: 'cm', suffix: 'cm' },
  { code: 'cm_syscebnl', suffix: 'cm_syscebnl' },
];

const reference = Bun.argv[2];
if (!reference) {
  throw new Error('usage: bun generate/bundle.ts <l10n_cm source directory>');
}

const read = async (relative: string): Promise<string> =>
  Bun.file(reference + '/data/template/' + relative).text();

const translated = (en: string, fr: string): Record<string, string> => ({
  en_US: en,
  ...(fr ? { fr } : {}),
});

const translatedOrNull = (en: string, fr: string): Record<string, string> | null =>
  en || fr ? translated(en, fr) : null;

const list = (value: string): readonly string[] =>
  value === '' ? [] : value.split(',').map((item) => item.trim());

const flag = (value: string): boolean => value === '1' || value === 'True';

const taxGroups = (rows: readonly CsvRecord[]) =>
  rows.map((row) => ({ xmlid: row.id, name: translated(row.name, row['name@fr']) }));

const fiscalPositions = (rows: readonly CsvRecord[]) =>
  rows.map((row) => ({
    xmlid: row.id,
    sequence: Number(row.sequence || 0),
    name: translated(row.name, row['name@fr']),
    autoApply: flag(row.auto_apply),
    vatRequired: flag(row.vat_required),
    countryRef: row.country_id || null,
    countryGroupXmlid: row.country_group_id || null,
  }));

interface MutableTax {
  xmlid: string;
  name: Record<string, string>;
  description: Record<string, string> | null;
  invoiceLabel: Record<string, string> | null;
  active: boolean;
  amount: string;
  amountType: string;
  typeTaxUse: string;
  taxGroupXmlid: string | null;
  fiscalPositionXmlids: readonly string[];
  originalTaxXmlids: readonly string[];
  repartitionLines: {
    repartitionType: string;
    documentType: string;
    factorPercent: string;
    tagNames: readonly string[];
    accountXmlid: string | null;
  }[];
}

const taxes = (rows: readonly CsvRecord[]) => {
  const result: MutableTax[] = [];
  let current: MutableTax | null = null;
  for (const row of rows) {
    if (row.id) {
      current = {
        xmlid: row.id,
        name: translated(row.name, row['name@fr']),
        description: translatedOrNull(row.description, row['description@fr']),
        invoiceLabel: row.invoice_label ? { en_US: row.invoice_label } : null,
        active: !row.active || flag(row.active),
        amount: row.amount || '0.0',
        amountType: row.amount_type || 'percent',
        typeTaxUse: row.type_tax_use || 'sale',
        taxGroupXmlid: row.tax_group_id || null,
        fiscalPositionXmlids: list(row.fiscal_position_ids),
        originalTaxXmlids: list(row.original_tax_ids),
        repartitionLines: [],
      };
      result.push(current);
    }
    if (!current) throw new Error('a repartition row appears before any tax row');
    current.repartitionLines.push({
      repartitionType: row['repartition_line_ids/repartition_type'],
      documentType: row['repartition_line_ids/document_type'],
      factorPercent: row['repartition_line_ids/factor_percent'] || '100',
      tagNames: list(row['repartition_line_ids/tag_ids']),
      accountXmlid: row['repartition_line_ids/account_id'] || null,
    });
  }
  return result;
};

const tagNamesOf = (rows: readonly MutableTax[]): readonly string[] => {
  const names: string[] = [];
  for (const tax of rows) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) if (!names.includes(tag)) names.push(tag);
    }
  }
  return names;
};

const chart = async (source: ChartSource) => {
  const [groupRows, taxRows, positionRows] = await Promise.all([
    read('account.tax.group-' + source.suffix + '.csv'),
    read('account.tax-' + source.suffix + '.csv'),
    read('account.fiscal.position-' + source.suffix + '.csv'),
  ]);
  const taxList = taxes(csvRecords(taxRows));
  return {
    taxGroups: taxGroups(csvRecords(groupRows)),
    fiscalPositions: fiscalPositions(csvRecords(positionRows)),
    taxes: taxList,
    tagNames: tagNamesOf(taxList),
  };
};

const charts = Object.fromEntries(
  await Promise.all(CHARTS.map(async (source) => [source.code, await chart(source)] as const)),
);

const bundle = {
  provenance: {
    addon: 'l10n_cm',
    odooCommit: ODOO_COMMIT,
    sources: CHARTS.flatMap((source) => [
      'data/template/account.tax.group-' + source.suffix + '.csv',
      'data/template/account.tax-' + source.suffix + '.csv',
      'data/template/account.fiscal.position-' + source.suffix + '.csv',
    ]),
  },
  charts,
};

await Bun.write('lib/bundle.json', JSON.stringify(bundle, null, 2) + '\n');
