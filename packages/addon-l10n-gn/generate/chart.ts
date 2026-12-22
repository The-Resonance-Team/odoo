/** Chart data of l10n_gn's template CSVs, shaped like Odoo's _parse_csv output. */
import { boolOf, countryCodeOf, splitList, translated, type TranslatedText } from './values';

export interface RepartitionLineDefinition {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface TaxDefinition {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly description: TranslatedText | null;
  readonly invoiceLabel: TranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly RepartitionLineDefinition[];
}

export interface TaxGroupDefinition {
  readonly xmlid: string;
  readonly name: TranslatedText;
  /** Not in the CSV: _compute_country_id (account_tax.py:48-51) uses the fiscal country. */
  readonly countryCode: string;
}

export interface FiscalPositionDefinition {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface ChartBundle {
  readonly taxGroups: readonly TaxGroupDefinition[];
  readonly fiscalPositions: readonly FiscalPositionDefinition[];
  readonly taxes: readonly TaxDefinition[];
}

export interface ChartCsvRows {
  readonly tax: readonly Record<string, string>[];
  readonly group: readonly Record<string, string>[];
  readonly position: readonly Record<string, string>[];
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/**
 * Rows of a tax CSV: a non-empty id starts a tax, empty ids continue the last
 * one, and each 'repartition_line_ids/...' group starts a new repartition line
 * (chart_template.py:1347-1400; TAX_TAG_DELIMITER is '||').
 */
function parseTaxCsv(rows: readonly Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!parsed.has(lastId)) parsed.set(lastId, { top: {}, repartition: [] });
      const record = parsed.get(lastId);
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        record!.top[key] = value;
      }
    }
    const record = parsed.get(lastId);
    if (!lastId || !record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        record.repartition.push({});
      }
      record.repartition[record.repartition.length - 1]![field] = value;
    }
  }
  return parsed;
}

const taxDefinitions = (rows: readonly Record<string, string>[]): TaxDefinition[] => {
  const parsed = parseTaxCsv(rows);
  return rows
    .filter((row) => row['id'])
    .map((row) => {
      const record = parsed.get(row['id']);
      if (!record) throw new Error(`missing parsed tax ${row['id']}`);
      const top = record.top;
      return {
        xmlid: row['id'] as string,
        name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
        description: top['description']
          ? translated(top['description'], top['description@fr'] ?? '')
          : null,
        invoiceLabel: top['invoice_label']
          ? translated(top['invoice_label'], top['invoice_label@fr'] ?? '')
          : null,
        amount: top['amount'] ?? null,
        // No amount_type cell: Odoo's account.tax default is 'percent'.
        amountType: top['amount_type'] || 'percent',
        typeTaxUse: top['type_tax_use'] ?? '',
        taxGroupXmlid: top['tax_group_id'] || null,
        fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
        originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
        repartitionLines: record.repartition.map((line) => ({
          repartitionType: line['repartition_type'] ?? '',
          documentType: line['document_type'] ?? '',
          // account.tax.repartition.line factor_percent default (account_tax.py:5220-5224).
          factorPercent: line['factor_percent'] || '100',
          tagNames: splitList(line['tag_ids'] ?? '', '||'),
          accountXmlid: line['account_id'] || null,
        })),
      };
    });
};

export function buildChartBundle(rows: ChartCsvRows): ChartBundle {
  return {
    taxGroups: rows.group.map((row) => ({
      xmlid: row['id'] ?? '',
      name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
      // The CSV has no country_id; the company's fiscal country is base.gn.
      countryCode: 'GN',
    })),
    fiscalPositions: rows.position.map((row) => ({
      xmlid: row['id'] ?? '',
      // account.fiscal.position.sequence is an Integer; the CSV always sets it here.
      sequence: Number(row['sequence'] || '0'),
      name: translated(row['name'] ?? '', ''),
      autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
      vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
      active: boolOf(row['active'] ?? '') ?? true,
      countryCode: countryCodeOf(row['country_id'] ?? ''),
      countryGroupXmlid: row['country_group_id'] || null,
    })),
    taxes: taxDefinitions(rows.tax),
  };
}
