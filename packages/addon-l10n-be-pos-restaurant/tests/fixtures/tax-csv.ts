import { BePosRestaurantError } from '../../index';
import type { CsvRow, TemplateFieldKinds } from '../../index';

/** Header of data/template/account.tax-be.csv, in file order. */
export const TAX_COLUMNS = [
  'id',
  'sequence',
  'description',
  'invoice_label',
  'name',
  'amount',
  'amount_type',
  'type_tax_use',
  'tax_group_id',
  'tax_scope',
  'active',
  'repartition_line_ids/repartition_type',
  'repartition_line_ids/document_type',
  'repartition_line_ids/tag_ids',
  'repartition_line_ids/account_id',
  'repartition_line_ids/factor_percent',
  'name@fr',
  'name@nl',
  'name@de',
  'description@fr',
  'description@nl',
  'description@de',
  'fiscal_position_ids',
  'original_tax_ids',
] as const;

/** One CSV row with every header cell present, empty unless given. */
export function row(values: Record<string, string>): CsvRow {
  return Object.fromEntries(TAX_COLUMNS.map((column) => [column, values[column] ?? '']));
}

/** data/template/account.tax-be.csv:1-5, cells transcribed. */
export function addonRows(): CsvRow[] {
  return [
    row({
      id: 'tax_alcohol_luxury',
      sequence: '10',
      description: 'Sale of alcohol and luxury goods',
      invoice_label: '21%',
      name: '21% Alcohol/Luxury',
      amount: '21.0',
      amount_type: 'percent',
      type_tax_use: 'sale',
      tax_group_id: 'tax_group_tva_21',
      tax_scope: 'consu',
      'repartition_line_ids/repartition_type': 'base',
      'repartition_line_ids/document_type': 'invoice',
      'repartition_line_ids/tag_ids': '03',
      'name@fr': '21% Alcool/Luxe',
      'name@nl': '21% Alcohol/Luxe',
      'name@de': '21% Alkohol/Luxusgüter',
      'description@fr': "Vente d'alcool et de produits de luxes",
      'description@nl': 'Verkoop van alcohol en luxegoederen',
      'description@de': 'Verkauf von Alkohol und Luxusgütern',
      fiscal_position_ids: 'fiscal_position_template_1,fiscal_position_template_5',
    }),
    row({
      'repartition_line_ids/repartition_type': 'tax',
      'repartition_line_ids/document_type': 'invoice',
      'repartition_line_ids/tag_ids': '54',
      'repartition_line_ids/account_id': 'a451',
    }),
    row({
      'repartition_line_ids/repartition_type': 'base',
      'repartition_line_ids/document_type': 'refund',
      'repartition_line_ids/tag_ids': '49',
    }),
    row({
      'repartition_line_ids/repartition_type': 'tax',
      'repartition_line_ids/document_type': 'refund',
      'repartition_line_ids/tag_ids': '64',
      'repartition_line_ids/account_id': 'a451',
    }),
  ];
}

/**
 * Field kinds of account.tax and of its repartition lines, keyed like the
 * per-model _fields lookup of _parse_csv.
 */
export const TAX_FIELD_KINDS: TemplateFieldKinds = {
  sequence: 'integer',
  amount: 'float',
  active: 'boolean',
  name: 'char',
  description: 'char',
  invoice_label: 'char',
  amount_type: 'other',
  type_tax_use: 'other',
  tax_group_id: 'other',
  tax_scope: 'other',
  fiscal_position_ids: 'other',
  original_tax_ids: 'other',
  repartition_line_ids: 'other',
  'repartition_line_ids.repartition_type': 'other',
  'repartition_line_ids.document_type': 'other',
  'repartition_line_ids.tag_ids': 'other',
  'repartition_line_ids.account_id': 'other',
  'repartition_line_ids.factor_percent': 'float',
};

/** The error code of a throwing call, or undefined when it does not throw. */
export function errorCode(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof BePosRestaurantError) return error.code;
    throw error;
  }
  return undefined;
}
