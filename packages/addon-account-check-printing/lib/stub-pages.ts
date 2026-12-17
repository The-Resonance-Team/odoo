// Pure port of account_check_printing/account.payment stub values and pages.
//
// Source: odoo-old/addons/account_check_printing/models/account_payment.py
// `_check_make_stub_pages`, `_check_build_page_info` and `_check_get_pages`
// (Odoo 20 @ 67611077d3ee). Invoices, reconciliation records and locale
// formatting stay in the caller: the functions take plain facts and return
// numeric values and page decisions.
import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

import { fillCheckLine, INV_LINES_PER_STUB } from './check-values';

export interface StubInvoice {
  readonly name: string | null;
  readonly ref: string | null;
  readonly moveType: string;
  readonly amountResidual: number;
  readonly amountTotal: number;
  readonly paymentState: string | null;
  readonly currencyRounding: number;
  readonly invoiceDateDue: string | null;
}

export interface StubPartial {
  readonly debitAmountCurrency: number;
  readonly creditAmountCurrency: number;
}

export interface StubLineValues {
  readonly dueDate: string | null;
  readonly number: string;
  /** Signed like the printed amount; formatting is the caller's. */
  readonly amountTotal: number;
  readonly amountResidual: number | '-';
  /** Signed like the printed amount. */
  readonly amountPaid: number;
  readonly amountDiscount: number | null;
  readonly amountWriteoff: number | null;
}

export interface StubHeaderLine {
  readonly header: true;
  readonly name: 'Bills' | 'Refunds';
}

export type StubLine = StubLineValues | StubHeaderLine;

export function isStubHeader(line: StubLine): line is StubHeaderLine {
  return 'header' in line;
}

/**
 * `account.move.is_outbound(include_receipts=True)`
 * (addons/account/models/account_move.py:7417-7422): money leaves the company.
 */
export function isOutboundMoveType(moveType: string, includeReceipts = true): boolean {
  return (
    moveType === 'in_invoice' ||
    moveType === 'out_refund' ||
    (includeReceipts && moveType === 'in_receipt')
  );
}

/**
 * The type groups of the stub (:327-331): bills and refunds. Other move types
 * have no group; Odoo's `next()` would raise StopIteration for them.
 */
export function stubTypeGroup(moveType: string): 'Bills' | 'Refunds' | null {
  if (moveType === 'in_invoice' || moveType === 'in_receipt') {
    return 'Bills';
  }
  if (moveType === 'out_refund') {
    return 'Refunds';
  }
  return null;
}

/**
 * `writeoff_ratio` (:307): the unpaid share of the reconciled total, unless
 * an early payment discount explains the difference.
 */
export function computeWriteoffRatio(
  totalPaid: number,
  paymentAmount: number,
  hasEpd: boolean,
): number {
  return totalPaid && !hasEpd ? (totalPaid - paymentAmount) / totalPaid : 0;
}

export interface PrepareStubLineInput {
  readonly invoice: StubInvoice;
  readonly partials: readonly StubPartial[];
  /** `current_amount`: the part of the payment allocated to this invoice. */
  readonly currentAmount?: number;
  /** Running gross amount across the stub lines. */
  readonly allocatedGross?: number;
  /** `self.amount`: the check amount. */
  readonly paymentAmount: number;
  /** `self.currency_id.rounding`. */
  readonly paymentCurrencyRounding: number;
  readonly writeoffRatio: number;
  /**
   * `_get_payment_term_epd_info` and `_is_early_payment_discount_applied`
   * facts for this invoice; null when no discount applies.
   */
  readonly epd?: {
    readonly discountAmountCurrency: number;
    readonly amountCurrency: number;
  } | null;
}

export interface PrepareStubLineResult {
  readonly values: StubLineValues;
  readonly allocatedGross: number;
}

/**
 * `prepare_vals` (:251-295): one stub line. Odoo formats the values with
 * `formatLang`; this port returns the numbers, signed the same way, and '-'
 * for a residual that is zero at the invoice currency rounding.
 */
export function prepareStubLine(input: PrepareStubLineInput): PrepareStubLineResult {
  const { invoice } = input;
  const invoiceName = invoice.name || '/';
  const number = invoice.ref ? `${invoiceName} - ${invoice.ref}` : invoiceName;
  const invoiceSign =
    isOutboundMoveType(invoice.moveType) || invoice.moveType === 'in_receipt' ? 1 : -1;
  const partialField = invoiceSign === 1 ? 'debitAmountCurrency' : 'creditAmountCurrency';

  const amountResidual = invoice.amountResidual - (input.currentAmount ?? 0);
  const amountResidualValue = isCurrencyZero(amountResidual, invoice.currencyRounding)
    ? '-'
    : invoiceSign * amountResidual;

  let amountPaid =
    input.currentAmount || input.partials.reduce((sum, partial) => sum + partial[partialField], 0);
  let amountDiscount = 0;
  let amountWriteoff = 0;
  let allocatedGross = input.allocatedGross ?? 0;
  if (
    input.partials.length > 0 &&
    (invoice.paymentState === 'in_payment' || invoice.paymentState === 'paid')
  ) {
    const epd = input.epd ?? null;
    if (epd) {
      const cashPaid = roundCurrency(
        (amountPaid * epd.discountAmountCurrency) / epd.amountCurrency,
        input.paymentCurrencyRounding,
      );
      amountDiscount = amountPaid - cashPaid;
      amountPaid = cashPaid;
    } else {
      const previousWriteoff = roundCurrency(
        allocatedGross * input.writeoffRatio,
        input.paymentCurrencyRounding,
      );
      allocatedGross += amountPaid;
      amountWriteoff =
        roundCurrency(allocatedGross * input.writeoffRatio, input.paymentCurrencyRounding) -
        previousWriteoff;
      amountPaid -= amountWriteoff;
    }
  }

  return {
    values: {
      dueDate: invoice.invoiceDateDue,
      number,
      amountTotal: invoiceSign * invoice.amountTotal,
      amountResidual: amountResidualValue,
      amountPaid: invoiceSign * amountPaid,
      amountDiscount: amountDiscount ? invoiceSign * amountDiscount : null,
      amountWriteoff: amountWriteoff ? invoiceSign * amountWriteoff : null,
    },
    allocatedGross,
  };
}

/**
 * The stub tail of `_check_make_stub_pages` (:350-367): without multi-stub
 * the lines are cropped to one page (8 lines plus an ellipsis slot when they
 * overflow), with it they split on pages of 9, moving a header off a page end.
 */
export function paginateStubLines<T extends StubLine>(
  stubLines: readonly T[],
  multiStub: boolean,
): T[][] {
  if (!multiStub) {
    const numStubLines =
      stubLines.length > INV_LINES_PER_STUB ? INV_LINES_PER_STUB - 1 : INV_LINES_PER_STUB;
    return [stubLines.slice(0, numStubLines)];
  }
  const stubPages: T[][] = [];
  let index = 0;
  while (index < stubLines.length) {
    const endsWithHeader =
      stubLines.length >= index + INV_LINES_PER_STUB &&
      isStubHeader(stubLines[index + INV_LINES_PER_STUB - 1]);
    const numStubLines = endsWithHeader ? INV_LINES_PER_STUB - 1 : INV_LINES_PER_STUB;
    stubPages.push(stubLines.slice(index, index + numStubLines));
    index += numStubLines;
  }
  return stubPages;
}

export interface CheckPageContext {
  readonly checkNumber: string | null;
  readonly manualSequencing: boolean;
  readonly date: string | null;
  readonly partnerName: string | null;
  readonly companyName: string | null;
  /** The currency record stays in the caller; it is passed through. */
  readonly currency: unknown;
  readonly state: string | null;
  /** The already formatted amount in Odoo; this port passes it through. */
  readonly amount: number;
  readonly checkAmountInWords: string | null;
  readonly memo: string | null;
  /** `len(self.move_id._get_reconciled_invoices())`. */
  readonly reconciledInvoiceCount: number;
  readonly multiStub: boolean;
}

export interface CheckPageInfo {
  readonly sequenceNumber: string | null;
  readonly manualSequencing: boolean;
  readonly date: string | null;
  readonly partnerName: string | null;
  readonly company: string | null;
  readonly currency: unknown;
  readonly state: string | null;
  readonly amount: number | 'VOID';
  readonly amountInWords: string | 'VOID';
  readonly memo: string | null;
  readonly stubCropped: boolean;
  readonly stubLines: StubLine[] | false;
}

/**
 * `_check_build_page_info` (:217-234): one page. Only the first page carries
 * the amount and its words; later stubs are VOID. The stub is cropped when it
 * overflows a single page.
 */
export function buildCheckPageInfo(
  index: number,
  stubLines: StubLine[] | false,
  context: CheckPageContext,
): CheckPageInfo {
  return {
    sequenceNumber: context.checkNumber,
    manualSequencing: context.manualSequencing,
    date: context.date,
    partnerName: context.partnerName,
    company: context.companyName,
    currency: context.currency,
    state: context.state,
    amount: index === 0 ? context.amount : 'VOID',
    amountInWords: index === 0 ? fillCheckLine(context.checkAmountInWords) : 'VOID',
    memo: context.memo,
    stubCropped: !context.multiStub && context.reconciledInvoiceCount > INV_LINES_PER_STUB,
    stubLines,
  };
}

/**
 * `_check_get_pages` (:236-243): one page per stub page, or one empty page.
 */
export function buildCheckPages(
  stubPages: readonly StubLine[][],
  context: CheckPageContext,
): CheckPageInfo[] {
  const pages: readonly (StubLine[] | false)[] = stubPages.length > 0 ? stubPages : [false];
  return pages.map((stubLines, index) => buildCheckPageInfo(index, stubLines, context));
}
