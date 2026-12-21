// Tax half of the Mexico chart bundle generator: account.tax-mx.csv rows.
//
// Each CSV row carries one repartition line group; _parse_csv
// (account/models/chart_template.py:1347-1400) creates one sub-record per row
// per repeated column group, so the tax record is the row with an id and every
// following row without one continues it. Amounts stay exact strings.
import { expectColumns } from './csv';
import { boolOf, numberOf, splitList, translated } from './values';

const TAX_COLUMNS = [
  'id',
  'sequence',
  'name',
  'description',
  'invoice_label',
  'amount',
  'amount_type',
  'type_tax_use',
  'tax_group_id',
  'tax_exigibility',
  'cash_basis_transition_account_id',
  'include_base_amount',
  'l10n_mx_tax_type',
  'l10n_mx_factor_type',
  'active',
  'repartition_line_ids/repartition_type',
  'repartition_line_ids/document_type',
  'repartition_line_ids/factor_percent',
  'repartition_line_ids/account_id',
  'repartition_line_ids/tag_ids',
  'description@es',
  'invoice_label@es',
  'fiscal_position_ids',
  'original_tax_ids',
] as const;

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      parsed.set(lastId, { top: {}, repartition: [] });
    }
    const record = parsed.get(lastId);
    if (!lastId || !record) continue;
    for (const [key, value] of Object.entries(row)) {
      if (!value || key === 'id' || key.includes('/')) continue;
      record.top[key] = value;
    }
    if (Object.keys(row).some((key) => key.startsWith('repartition_line_ids/') && row[key])) {
      const line: Record<string, string> = {};
      for (const [key, value] of Object.entries(row)) {
        if (!value || !key.includes('/')) continue;
        line[key.slice(key.indexOf('/') + 1)] = value;
      }
      record.repartition.push(line);
    }
  }
  return parsed;
}

/** The bundle's tax rows: top-level fields plus their repartition lines. */
export function parseTaxes(taxRows: Record<string, string>[]) {
  expectColumns('account.tax-mx.csv', taxRows, TAX_COLUMNS);
  const parsed = parseTaxCsv(taxRows);
  return taxRows
    .filter((row) => row['id'])
    .map((row) => {
      const record = parsed.get(row['id'] as string) as ParsedTax;
      const tax = record.top;
      return {
        xmlid: row['id'] as string,
        sequence: numberOf(tax['sequence'] ?? ''),
        name: translated(tax['name'] ?? '', tax['name@es'] ?? ''),
        description: translated(tax['description'] ?? '', tax['description@es'] ?? ''),
        invoiceLabel: translated(tax['invoice_label'] ?? '', tax['invoice_label@es'] ?? ''),
        amount: tax['amount'] ?? null,
        amountType: tax['amount_type'] || 'percent',
        typeTaxUse: tax['type_tax_use'] ?? '',
        taxGroupXmlid: tax['tax_group_id'] || null,
        taxExigibility: tax['tax_exigibility'] || null,
        cashBasisTransitionAccountXmlid: tax['cash_basis_transition_account_id'] || null,
        includeBaseAmount: boolOf(tax['include_base_amount'] ?? ''),
        l10nMxTaxType: tax['l10n_mx_tax_type'] || null,
        l10nMxFactorType: tax['l10n_mx_factor_type'] || null,
        active: boolOf(tax['active'] ?? ''),
        fiscalPositionXmlids: splitList(tax['fiscal_position_ids'] ?? '', ','),
        originalTaxIds: splitList(tax['original_tax_ids'] ?? '', ','),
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
