// Port of the record comparison helpers of Odoo 20's account tests:
//   odoo/tests/common.py assertRecordValues
//   l10n_account_edi_ubl_cii_tests/tests/common.py assert_same_invoice :71-97
//
// Records become plain objects keyed by Odoo field name; the functions return
// the differences instead of raising. assert_same_invoice's invoice_date is
// fields.Date.from_string(invoice1.date): both sides are ISO date strings here.

export type RecordValues = Readonly<Record<string, unknown>>;

export interface RecordMismatch {
  readonly index: number;
  readonly field: string;
  readonly expected: unknown;
  readonly actual: unknown;
}

/**
 * assertRecordValues(records, expected_values): every expected field of every
 * record must match, and both lists must have the same length.
 */
export function recordValueMismatches(
  records: readonly RecordValues[],
  expectedValues: readonly RecordValues[],
): RecordMismatch[] {
  const mismatches: RecordMismatch[] = [];
  for (const [index, record] of records.entries()) {
    const expected = expectedValues[index];
    if (!expected) {
      continue;
    }
    for (const [field, value] of Object.entries(expected)) {
      if (record[field] !== value) {
        mismatches.push({ index, field, expected: value, actual: record[field] });
      }
    }
  }
  if (records.length !== expectedValues.length) {
    mismatches.push({
      index: Math.min(records.length, expectedValues.length),
      field: '__len__',
      expected: expectedValues.length,
      actual: records.length,
    });
  }
  return mismatches;
}

export interface SameInvoiceOptions {
  readonly invoiceKwargs?: RecordValues;
  /** Per-line extra fields, the invoice_kwargs['invoice_line_ids'] of Odoo. */
  readonly invoiceLineKwargs?: readonly RecordValues[];
}

/**
 * assert_same_invoice(invoice1, invoice2): the line count, the header values
 * of invoice1 (partner, date, currency and the three totals) and the line
 * values (quantity, price unit, discount, product and UoM) must match on
 * invoice2. Extra fields come from invoice_kwargs, as in Odoo.
 */
export function sameInvoiceMismatches(
  expected: RecordValues,
  actual: RecordValues,
  options: SameInvoiceOptions = {},
): RecordMismatch[] {
  const expectedLines = asRecords(expected.invoice_line_ids);
  const actualLines = asRecords(actual.invoice_line_ids);
  const mismatches: RecordMismatch[] = [];
  if (expectedLines.length !== actualLines.length) {
    mismatches.push({
      index: 0,
      field: 'invoice_line_ids',
      expected: expectedLines.length,
      actual: actualLines.length,
    });
  }
  const invoiceKwargs = options.invoiceKwargs ?? {};
  mismatches.push(
    ...recordValueMismatches(
      [actual],
      [
        {
          partner_id: expected.partner_id,
          invoice_date: expected.date,
          currency_id: expected.currency_id,
          amount_untaxed: expected.amount_untaxed,
          amount_tax: expected.amount_tax,
          amount_total: expected.amount_total,
          ...invoiceKwargs,
        },
      ],
    ),
  );
  const lineKwargs = options.invoiceLineKwargs ?? expectedLines.map(() => ({}));
  mismatches.push(
    ...recordValueMismatches(
      actualLines,
      expectedLines.map((line, index) => ({
        quantity: line.quantity,
        price_unit: line.price_unit,
        discount: line.discount,
        product_id: line.product_id,
        product_uom_id: line.product_uom_id,
        ...lineKwargs[index],
      })),
    ),
  );
  return mismatches;
}

function asRecords(value: unknown): readonly RecordValues[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (entry): entry is RecordValues => typeof entry === 'object' && entry !== null,
  );
}
