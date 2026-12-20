// HSN/SAC helpers of Odoo 20's l10n_in
// (l10n_in/models/product_template.py, account_invoice.py and account_move_line.py).

/**
 * `_l10n_in_extract_digits` (account_invoice.py:558-563): every digit run,
 * concatenated; '' for an empty value.
 */
export function extractDigits(value: string | null | undefined): string {
  if (!value) return '';
  return (value.match(/\d+/g) ?? []).join('');
}

/**
 * `_l10n_in_is_service_hsn` (account_invoice.py:570-572): a service HSN/SAC
 * starts with '99' once non-digits are removed.
 */
export function isServiceHsn(hsnCode: string | null | undefined): boolean {
  return extractDigits(hsnCode).startsWith('99');
}

const HSN_SHAPE = /^\d{4}$|^\d{6}$|^\d{8}$/;

/** Odoo's HSN shape test shared by the line and product checks: 4, 6 or 8 digits. */
export function isHsnShapeValid(hsnCode: string | null | undefined): boolean {
  return !!hsnCode && HSN_SHAPE.test(hsnCode);
}

export interface HsnCodeError {
  readonly code: 'missing' | 'invalid';
  readonly message: string;
}

/**
 * `_l10n_in_check_invalid_hsn_code` (account_move_line.py:59-71): the digits of
 * the line HSN must exist and be exactly 4, 6 or 8 digits long. Odoo returns a
 * translated message or False; the English source is returned here.
 */
export function hsnCodeError(input: {
  readonly hsnCode: string | null | undefined;
  readonly lineName: string;
  readonly productName: string | null | undefined;
}): HsnCodeError | null {
  const hsnCode = extractDigits(input.hsnCode);
  if (!hsnCode) {
    return {
      code: 'missing',
      message: `HSN code is not set in product line ${input.lineName}`,
    };
  }
  if (!HSN_SHAPE.test(hsnCode)) {
    const productLine = input.productName || input.lineName;
    return {
      code: 'invalid',
      message: `Invalid HSN Code (${hsnCode}) in product line ${productLine}`,
    };
  }
  return null;
}

/** Digit-length suffixes of the invoice HSN warning (account_invoice.py:276-280). */
export const INVOICE_HSN_DIGIT_SUFFIXES: Readonly<Record<string, string>> = {
  '4': '4 digits, 6 digits or 8 digits',
  '6': '6 digits or 8 digits',
  '8': '8 digits',
};

/** Digit-length suffixes of the product HSN warning (product_template.py:24-28). */
export const PRODUCT_HSN_DIGIT_SUFFIXES: Readonly<Record<string, string>> = {
  '4': 'either 4, 6 or 8',
  '6': 'either 6 or 8',
  '8': '8',
};

/**
 * `_compute_l10n_in_hsn_warning` (product_template.py:22-41): a sale product
 * with an HSN code warns unless it is 4/6/8 digits long and at least as long as
 * the largest active company digit setting. Null means no warning.
 */
export function productHsnWarning(input: {
  readonly saleOk: boolean;
  readonly hsnCode: string | null | undefined;
  readonly activeHsnCodeDigitLen: number;
}): string | null {
  const { hsnCode, activeHsnCodeDigitLen } = input;
  const checkHsn = input.saleOk && !!hsnCode && activeHsnCodeDigitLen > 0;
  if (checkHsn && (!HSN_SHAPE.test(hsnCode!) || hsnCode!.length < activeHsnCodeDigitLen)) {
    return `HSN code field must consist solely of digits and be ${
      PRODUCT_HSN_DIGIT_SUFFIXES[String(activeHsnCodeDigitLen)]
    } in length.`;
  }
  return null;
}

/** One invoice line for the HSN warning. */
export interface HsnWarningLine {
  readonly id: number;
  /** `_origin.id`: the persisted record, null for a new line. */
  readonly originId: number | null;
  readonly displayType: string;
  readonly taxIds: readonly number[];
  readonly hsnCode: string | null | undefined;
}

/**
 * The line selection of `_compute_l10n_in_warning` (account_invoice.py:250-295):
 * a regular GST company with an HSN digit setting warns on product lines with
 * taxes when the HSN code is missing, malformed or shorter than the setting.
 * B2C lines are skipped when B2C HSN reporting is disabled. Returns the origin
 * ids Odoo puts in the warning action domain.
 */
export function invalidInvoiceHsnLineIds(
  lines: readonly HsnWarningLine[],
  input: {
    readonly registrationType: 'regular' | 'composition' | null;
    readonly hsnCodeDigit: string | null;
    readonly disableB2cHsnReporting: boolean;
    readonly gstTreatment: string | null;
    readonly b2bTreatments: readonly string[];
  },
): number[] {
  if (
    input.registrationType !== 'regular' ||
    !input.hsnCodeDigit ||
    (input.disableB2cHsnReporting &&
      !(input.gstTreatment !== null && input.b2bTreatments.includes(input.gstTreatment)))
  ) {
    return [];
  }
  const invalid: number[] = [];
  for (const line of lines) {
    if (line.displayType !== 'product' || line.taxIds.length === 0 || line.originId === null)
      continue;
    const hsnCode = line.hsnCode ?? '';
    if (!HSN_SHAPE.test(hsnCode) || hsnCode.length < Number(input.hsnCodeDigit)) {
      invalid.push(line.originId);
    }
  }
  return invalid;
}
