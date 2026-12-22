// Pure port of the Jordan submission validations.
// Source: odoo-old/addons/l10n_jo_edi/models/account_move.py and res_company.py
// (Odoo 20 @ 67611077d3ee):
//   _l10n_jo_edi_get_validation_errors :232-234
//   _l10n_jo_edi_get_field_errors      :236-293
//   _l10n_jo_edi_get_config_errors     :21-38 (res_company.py)
// and ir_attachment.py:9-20.
//
// Each function returns Odoo's English source messages, in Odoo's order. The
// caller owns the recordsets, the translation and the UI actions.

/** One invoice line as the field checks read it. */
export interface JoInvoiceLineRef {
  readonly displayType: string | null;
  readonly quantity: number;
  readonly priceUnit: number;
  readonly taxCount: number;
}

export interface JoFieldErrorInput {
  readonly hasPaymentMethod: boolean;
  readonly invoiceType: string | null;
  readonly taxPayerType: string | null;
  readonly customerVat: string | null;
  readonly supplierVat: string | null;
  readonly moveType: string;
  readonly hasReversedEntry: boolean;
  readonly sameCurrencyAsReversed: boolean;
  readonly ref: string | null;
  readonly invoiceLines: readonly JoInvoiceLineRef[];
  readonly companyVat: string | null;
  readonly companyCountryCode: string | null;
  readonly companyName: string;
}

const NON_LINE_TYPES: ReadonlySet<string> = new Set([
  'line_section',
  'line_subsection',
  'line_note',
]);

// Python str.isdigit(): every character is a digit (Unicode decimal digits
// here; Python also accepts some other numeric categories).
function isDigits(value: string): boolean {
  return /^\p{Nd}+$/u.test(value);
}

/**
 * _l10n_jo_edi_get_field_errors (account_move.py:236-293): the invoice-level
 * requirements of the JoFotara portal, one message per defect and per line.
 */
export function joFieldErrors(input: JoFieldErrorInput): string[] {
  const errorMessages: string[] = [];
  if (!input.hasPaymentMethod) {
    errorMessages.push('Please select a "Payment Method" before submission.');
  }
  if (!input.invoiceType) {
    errorMessages.push(
      'Please select an "Invoice Type" before submitting this invoice to JoFotara.',
    );
  }
  if (
    (input.invoiceType === 'transit' ||
      input.invoiceType === 'foreign' ||
      input.invoiceType === 'freezone') &&
    input.taxPayerType !== 'sales'
  ) {
    errorMessages.push(
      'To issue the selected "Invoice Type", please set the "Taxpayer Type" to ' +
        '"Registered in the sales tax" by going to Accounting > Configuration > ' +
        'Settings > Electronic Invoicing (Jordan)',
    );
  }
  if (input.customerVat && !isDigits(input.customerVat)) {
    errorMessages.push(
      'JoFotara portal cannot process customer "VAT" with non-digit characters in it',
    );
  }
  if (input.supplierVat && !isDigits(input.supplierVat)) {
    errorMessages.push(
      'JoFotara portal cannot process supplier "VAT" with non-digit characters in it',
    );
  }
  if (input.moveType === 'out_refund') {
    if (!input.hasReversedEntry) {
      errorMessages.push('Please use "Reversal of" to link this credit note with an Invoice');
    } else if (!input.sameCurrencyAsReversed) {
      errorMessages.push(
        'Please make sure the currency of the credit note is the same as the related invoice',
      );
    }
    if (!input.ref) {
      errorMessages.push(
        'Please make sure the "Customer Reference" contains the reason for the return',
      );
    }
  }
  const invoicedLines = input.invoiceLines.filter(
    (line) => line.displayType === null || !NON_LINE_TYPES.has(line.displayType),
  );
  if (invoicedLines.some((line) => line.quantity < 0 || line.priceUnit < 0)) {
    errorMessages.push(
      'JoFotara portal cannot process negative quantity nor negative price on invoice lines',
    );
  }
  for (const line of invoicedLines) {
    if (input.taxPayerType === 'income' && line.taxCount !== 0) {
      errorMessages.push(
        'No taxes are allowed on invoice lines for taxpayers unregistered in the sales tax',
      );
    } else if (input.taxPayerType === 'sales' && line.taxCount !== 1) {
      errorMessages.push(
        'One general tax per invoice line is expected for taxpayers registered in the sales tax',
      );
    } else if (input.taxPayerType === 'special' && line.taxCount !== 2) {
      errorMessages.push(
        'One special and one general tax per invoice line is expected for taxpayers registered in the special tax',
      );
    }
  }
  const missingFields: string[] = [];
  if (!input.companyVat) {
    missingFields.push('TIN');
  }
  if (!input.companyCountryCode) {
    missingFields.push('Country');
  }
  if (missingFields.length) {
    errorMessages.push(
      `Please define the following for ${input.companyName}: ` +
        missingFields.map((field) => `"${field}"`).join(', '),
    );
  }
  if (input.companyCountryCode && input.companyCountryCode !== 'JO') {
    errorMessages.push(`${input.companyName}'s "Country" must be Jordan`);
  }
  return errorMessages;
}

export interface JoCompanyConfig {
  readonly clientIdentifier: string | null;
  readonly secretKey: string | null;
  readonly taxPayerType: string | null;
  readonly sequenceIncomeSource: string | null;
}

/**
 * _l10n_jo_edi_get_config_errors (res_company.py:21-38): all missing settings
 * as one message, so a batch collapses invoices sharing it into one alert.
 */
export function joConfigErrors(company: JoCompanyConfig): string[] {
  const errorMessages: string[] = [];
  if (!company.clientIdentifier) {
    errorMessages.push('"Client ID" is missing.');
  }
  if (!company.secretKey) {
    errorMessages.push('"Secret Key" is missing.');
  }
  if (!company.taxPayerType) {
    errorMessages.push('"Taxpayer Type" is missing.');
  }
  if (!company.sequenceIncomeSource) {
    errorMessages.push('"Sequence of Income Source" is missing.');
  }
  if (!errorMessages.length) {
    return [];
  }
  return [
    `${errorMessages.join('\n')} \nTo set: Configuration > Settings > Electronic Invoicing (Jordan)`,
  ];
}

/** _l10n_jo_edi_get_validation_errors (account_move.py:232-234): config errors then field errors. */
export function joValidationErrors(
  configErrors: readonly string[],
  fieldErrors: readonly string[],
): string[] {
  return [...configErrors, ...fieldErrors];
}

/**
 * _l10n_jo_is_exempt_tax (account_tax.py:7-11): whether the tax is one of the
 * taxes carrying the exempt report tags. The tag lookup and the tax search
 * stay with the caller; only the id membership is ported.
 */
export function joIsExemptTax(taxId: number, exemptTaxIds: readonly number[]): boolean {
  return exemptTaxIds.includes(taxId);
}

/**
 * _except_submitted_invoices_pdfs (ir_attachment.py:9-20): an invoice PDF
 * attachment of a move already sent to JoFotara (it has a QR) cannot be
 * deleted. Returns Odoo's UserError message or null; the caller raises it.
 */
export function joInvoicePdfDeleteError(input: {
  readonly resModel: string | null;
  readonly hasResId: boolean;
  readonly resField: string | null;
  readonly moveExists: boolean;
  readonly moveHasJoQr: boolean;
}): string | null {
  const isInvoicePdf =
    input.resModel === 'account.move' &&
    input.hasResId &&
    input.resField === 'invoice_pdf_report_file';
  if (!isInvoicePdf || !input.moveExists || !input.moveHasJoQr) {
    return null;
  }
  return 'You cannot delete this Invoice PDF as it has been submitted to JoFotara';
}
