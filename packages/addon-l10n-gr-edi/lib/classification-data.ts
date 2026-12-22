/**
 * myDATA classification tables from Odoo 20
 * `l10n_gr_edi/models/preferred_classification.py`.
 *
 * `CLASSIFICATION_MAP` is generated data (one JSON line per invoice type),
 * transcribed from the Python literal at lines 4-515. Labels of the selection
 * lists are UI text and are not ported; only the codes that pure behavior
 * reads are kept.
 */
import rawClassificationMap from './classification-map.json';

/** One invoice type's allowed categories, or `associate` (linked invoice). */
export type ClassificationEntry = 'associate' | Record<string, 'all_above' | readonly string[]>;

/** `CLASSIFICATION_MAP` (preferred_classification.py:4-515). */
export const CLASSIFICATION_MAP = rawClassificationMap as unknown as Record<
  string,
  ClassificationEntry
>;

/**
 * Invoice type codes from `INVOICE_TYPES_SELECTION`
 * (preferred_classification.py:516-562). The labels are UI.
 */
export const INVOICE_TYPE_CODES = [
  '1.1',
  '1.2',
  '1.3',
  '1.4',
  '1.5',
  '1.6',
  '2.1',
  '2.2',
  '2.3',
  '2.4',
  '3.1',
  '3.2',
  '5.1',
  '5.2',
  '6.1',
  '6.2',
  '7.1',
  '8.1',
  '8.2',
  '11.1',
  '11.2',
  '11.3',
  '11.4',
  '11.5',
  '13.1',
  '13.2',
  '13.3',
  '13.4',
  '13.30',
  '13.31',
  '14.1',
  '14.2',
  '14.3',
  '14.4',
  '14.5',
  '14.30',
  '14.31',
  '15.1',
  '16.1',
  '17.1',
  '17.2',
  '17.3',
  '17.4',
  '17.5',
  '17.6',
] as const;

/** `ALL_INVOICE_TYPES` (preferred_classification.py:811). */
export const ALL_INVOICE_TYPES: readonly string[] = INVOICE_TYPE_CODES;

/** `INVOICE_TYPES_HAVE_INCOME` (preferred_classification.py:769-772). */
export const INVOICE_TYPES_HAVE_INCOME = [
  '1.1',
  '1.2',
  '1.3',
  '1.4',
  '1.5',
  '1.6',
  '2.1',
  '2.2',
  '2.3',
  '2.4',
  '3.1',
  '3.2',
  '5.1',
  '5.2',
  '6.1',
  '6.2',
  '7.1',
  '8.1',
  '8.2',
  '11.1',
  '11.2',
  '11.3',
  '11.4',
  '11.5',
  '17.3',
  '17.4',
] as const;

/** `INVOICE_TYPES_HAVE_EXPENSE` (preferred_classification.py:774-778). */
export const INVOICE_TYPES_HAVE_EXPENSE = [
  '1.1',
  '1.4',
  '1.5',
  '1.6',
  '2.1',
  '2.4',
  '3.1',
  '3.2',
  '5.1',
  '5.2',
  '7.1',
  '8.1',
  '8.2',
  '13.1',
  '13.2',
  '13.3',
  '13.4',
  '13.30',
  '13.31',
  '14.1',
  '14.2',
  '14.3',
  '14.4',
  '14.5',
  '14.30',
  '14.31',
  '15.1',
  '16.1',
  '17.1',
  '17.2',
  '17.5',
  '17.6',
] as const;

/** `CLASSIFICATION_CATEGORY_EXPENSE` (preferred_classification.py:785-789). */
export const CLASSIFICATION_CATEGORY_EXPENSE = [
  'category2_1',
  'category2_2',
  'category2_3',
  'category2_4',
  'category2_5',
  'category2_6',
  'category2_7',
  'category2_8',
  'category2_9',
  'category2_10',
  'category2_11',
  'category2_12',
  'category2_13',
  'category2_14',
  'category2_95',
] as const;

/** VAT classification codes, first column of `CLASSIFICATION_VAT_SELECTION` (preferred_classification.py:716-723). */
export const CLASSIFICATION_VAT_TYPES = [
  'VAT_361',
  'VAT_362',
  'VAT_363',
  'VAT_364',
  'VAT_365',
  'VAT_366',
] as const;

/** `TYPES_WITH_SEND_EXPENSE` (preferred_classification.py:813). */
export const TYPES_WITH_SEND_EXPENSE = ['3.1', '3.2'] as const;

/** `TYPES_WITH_CORRELATE_INVOICE` (preferred_classification.py:815). */
export const TYPES_WITH_CORRELATE_INVOICE = ['1.6', '2.4', '5.1'] as const;

/** `TYPES_WITH_VAT_EXEMPT` (preferred_classification.py:817). */
export const TYPES_WITH_VAT_EXEMPT = ['3.1', '3.2'] as const;

/** `TYPES_WITH_FORBIDDEN_COUNTERPART` (preferred_classification.py:819). */
export const TYPES_WITH_FORBIDDEN_COUNTERPART = [
  '11.1',
  '11.2',
  '11.3',
  '11.4',
  '11.5',
  '17.3',
  '17.4',
] as const;

/** `TYPES_WITH_MANDATORY_COUNTERPART` (preferred_classification.py:821). */
export const TYPES_WITH_MANDATORY_COUNTERPART = ['7.1', '3.1'] as const;

/** `TYPES_WITH_FORBIDDEN_PAYMENT` (preferred_classification.py:823). */
export const TYPES_WITH_FORBIDDEN_PAYMENT = ['17.3', '17.4'] as const;

/** `TYPES_WITH_MANDATORY_PAYMENT` (preferred_classification.py:825). */
export const TYPES_WITH_MANDATORY_PAYMENT = ALL_INVOICE_TYPES.filter(
  (invType) => !(TYPES_WITH_FORBIDDEN_PAYMENT as readonly string[]).includes(invType),
);

/** `TYPES_WITH_FORBIDDEN_QUANTITY` (preferred_classification.py:827). */
export const TYPES_WITH_FORBIDDEN_QUANTITY = [
  '2.1',
  '2.2',
  '2.3',
  '7.1',
  '8.1',
  '8.2',
  '11.2',
] as const;

/** `TYPES_WITH_FORBIDDEN_CLASSIFICATION` (preferred_classification.py:829). */
export const TYPES_WITH_FORBIDDEN_CLASSIFICATION = ['3.2'] as const;

/** `TYPES_WITH_MANDATORY_DETAIL_TYPE` (preferred_classification.py:831). */
export const TYPES_WITH_MANDATORY_DETAIL_TYPE = ['1.5'] as const;

/** `TYPES_WITH_VAT_CATEGORY_8` (preferred_classification.py:833). */
export const TYPES_WITH_VAT_CATEGORY_8 = ['3.1', '3.2', '8.1', '8.2', '17.3', '17.4'] as const;

/** `COMBINATIONS_WITH_POSSIBLE_EMPTY_TYPE` (preferred_classification.py:835). */
export const COMBINATIONS_WITH_POSSIBLE_EMPTY_TYPE: readonly (readonly [string, string])[] = [
  ['1.1', 'category1_95'],
  ['3.2', 'category1_95'],
  ['5.1', 'category1_95'],
];

/** `VAT_CATEGORY_TO_RATE` (preferred_classification.py:837-848). */
export const VAT_CATEGORY_TO_RATE: Readonly<Record<number, number>> = {
  1: 24.0,
  2: 13.0,
  3: 6.0,
  4: 17.0,
  5: 9.0,
  6: 4.0,
  7: 0.0,
  8: 0.0,
  9: 3.0,
  10: 4.0,
};

/** `VALID_TAX_CATEGORY_MAP` (preferred_classification.py:850-859). */
export const VALID_TAX_CATEGORY_MAP: Readonly<Record<number, number>> = {
  24: 1,
  13: 2,
  6: 3,
  17: 4,
  9: 5,
  4: 6,
  3: 9,
  0: 7,
};

/** `VALID_TAX_AMOUNTS` (preferred_classification.py:861), in Odoo's key order. */
export const VALID_TAX_AMOUNTS: readonly number[] = [24, 13, 6, 17, 9, 4, 3, 0];

/** `(inv_type, cls_category) in COMBINATIONS_WITH_POSSIBLE_EMPTY_TYPE`. */
export function hasPossibleEmptyType(invType: string, clsCategory: string): boolean {
  return COMBINATIONS_WITH_POSSIBLE_EMPTY_TYPE.some(
    ([type, category]) => type === invType && category === clsCategory,
  );
}
