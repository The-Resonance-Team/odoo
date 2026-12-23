// Pure port of the POS web-client overrides. Source:
// odoo-old/addons/l10n_vn_edi_viettel_pos/static/src/overrides/.
// The OWL components, dialogs and RPC calls stay in the caller; these
// functions only decide the values the overrides compute or check.

/** `isVietnamCompany` (models/pos_store.js:7-9): the company's fiscal
 * country is Vietnam. */
export function isVietnamCompany(fiscalCountryCode: string | null | undefined): boolean {
  return fiscalCountryCode === 'VN';
}

/** The `title`/`body` of an `AlertDialog`. */
export interface PosAlertDialog {
  readonly title: string;
  readonly body: string;
}

export interface OrderValidationValues {
  readonly fiscalCountryCode: string | null | undefined;
  /** `this.order.to_invoice`. */
  readonly toInvoice: boolean | undefined;
  /** `this.pos.config.l10n_vn_auto_send_to_sinvoice`. */
  readonly autoSendToSinvoice: boolean;
  /** `this.pos.config._is_vn_edi_pos_applicable`. */
  readonly isVnEdiPosApplicable: boolean;
}

/**
 * `OrderPaymentValidation.isOrderValid` (utils/order_payment_validation.js:9-25):
 * invoicing in Vietnam with auto-send requires a POS or company symbol.
 * `null` means the base validation result stands.
 */
export function orderValidationError(values: OrderValidationValues): PosAlertDialog | null {
  if (!isVietnamCompany(values.fiscalCountryCode) || !values.toInvoice) {
    return null;
  }
  if (values.autoSendToSinvoice && !values.isVnEdiPosApplicable) {
    return {
      title: 'Configuration Error',
      body: "Set a POS Symbol or disable 'Auto-send to SInvoice.'",
    };
  }
  return null;
}

export interface FinalizeValidationValues {
  readonly fiscalCountryCode: string | null | undefined;
  readonly autoSendToSinvoice: boolean;
  readonly toInvoice: boolean | undefined;
  /** `this.order.l10n_vn_sinvoice_state`. */
  readonly sinvoiceState: string | null | undefined;
  /** `this.pos.data.network.warningTriggered`. */
  readonly networkWarningTriggered: boolean;
  /** `navigator.onLine`. */
  readonly isOnline: boolean;
}

/**
 * `OrderPaymentValidation.finalizeValidation`
 * (utils/order_payment_validation.js:26-43): after validation, warn when the
 * invoice is still waiting to be sent and the network is down or has already
 * warned. `null` means no warning.
 */
export function finalizeValidationError(values: FinalizeValidationValues): PosAlertDialog | null {
  if (
    isVietnamCompany(values.fiscalCountryCode) &&
    values.autoSendToSinvoice &&
    values.toInvoice &&
    values.sinvoiceState === 'ready_to_send' &&
    (!values.networkWarningTriggered || !values.isOnline)
  ) {
    return {
      title: 'SInvoice Error',
      body: 'SInvoice transmission failed. Please check the backend for details and retry.',
    };
  }
  return null;
}

export interface ShouldDownloadInvoiceValues {
  readonly fiscalCountryCode: string | null | undefined;
  readonly autoSendToSinvoice: boolean;
  /** `this.order.l10n_vn_has_sinvoice_pdf`. */
  readonly hasSinvoicePdf: boolean;
}

/**
 * `OrderPaymentValidation.shouldDownloadInvoice`
 * (utils/order_payment_validation.js:44-53): with auto-send, do not download
 * an invoice whose SInvoice PDF is not available yet. `null` means the base
 * decision stands.
 */
export function shouldDownloadInvoice(values: ShouldDownloadInvoiceValues): boolean | null {
  if (
    isVietnamCompany(values.fiscalCountryCode) &&
    values.autoSendToSinvoice &&
    !values.hasSinvoicePdf
  ) {
    return false;
  }
  return null;
}

export interface InvoiceButtonCommandValues {
  readonly fiscalCountryCode: string | null | undefined;
  readonly autoSendToSinvoice: boolean;
  /** `this.isAlreadyInvoiced`. */
  readonly isAlreadyInvoiced: boolean;
  /** The base `commandName`. */
  readonly baseCommandName: string;
}

/**
 * `InvoiceButton.commandName`
 * (components/invoice_button/invoice_button.js:23-32): an already invoiced
 * order in Vietnam with auto-send is printed as a tax invoice.
 */
export function invoiceButtonCommandName(values: InvoiceButtonCommandValues): string {
  if (
    isVietnamCompany(values.fiscalCountryCode) &&
    values.autoSendToSinvoice &&
    values.isAlreadyInvoiced
  ) {
    return 'Print Tax Invoice';
  }
  return values.baseCommandName;
}

export interface FetchInvoiceFilesValues {
  readonly fiscalCountryCode: string | null | undefined;
  /** `order.l10n_vn_sinvoice_state`. */
  readonly sinvoiceState: string | null | undefined;
  readonly hasSinvoicePdf: boolean;
  /** `order.raw.account_move` (truthy when the order has a move). */
  readonly accountMoveId: unknown;
}

/**
 * `InvoiceButton._downloadInvoice`
 * (components/invoice_button/invoice_button.js:6-22): before downloading, a
 * sent Vietnam invoice without a stored SInvoice PDF asks the backend to
 * fetch its files.
 */
export function shouldFetchInvoiceFiles(values: FetchInvoiceFilesValues): boolean {
  return (
    isVietnamCompany(values.fiscalCountryCode) &&
    values.sinvoiceState === 'sent' &&
    !values.hasSinvoicePdf &&
    Boolean(values.accountMoveId)
  );
}

export interface PromptRefundReasonValues {
  readonly fiscalCountryCode: string | null | undefined;
  readonly autoSendToSinvoice: boolean;
  readonly toInvoice: boolean | undefined;
  /** A line of the current order is a refunded order line. */
  readonly hasRefundLine: boolean;
}

/**
 * `PaymentScreen.toggleIsToInvoice`
 * (components/payment_screen/payment_screen.js:10-26): when enabling
 * invoicing for a refund order in Vietnam with auto-send, ask for the credit
 * note reason.
 */
export function shouldPromptRefundReason(values: PromptRefundReasonValues): boolean {
  return (
    isVietnamCompany(values.fiscalCountryCode) &&
    values.autoSendToSinvoice &&
    !values.toInvoice &&
    values.hasRefundLine
  );
}

export interface ShouldInvoiceRefundValues {
  readonly fiscalCountryCode: string | null | undefined;
  /** `order.isRefund`. */
  readonly isRefund: boolean;
  /** The base `shouldInvoiceRefund` result. */
  readonly baseShouldInvoice: boolean;
}

/**
 * `PaymentScreen.shouldInvoiceRefund`
 * (components/payment_screen/payment_screen.js:27-35): the base auto-enables
 * invoicing for refunded orders; in Vietnam it is reset so the user enables
 * it manually and gives a reason.
 */
export function shouldInvoiceRefund(values: ShouldInvoiceRefundValues): boolean {
  if (isVietnamCompany(values.fiscalCountryCode) && values.isRefund) {
    return false;
  }
  return values.baseShouldInvoice;
}

/**
 * `TicketScreen.onDoRefund` (components/ticket_screen/ticket_screen.js:7-12):
 * after refunding in Vietnam, the new order is not invoiced by default.
 * `null` means the value is unchanged.
 */
export function refundOrderToInvoice(fiscalCountryCode: string | null | undefined): false | null {
  return isVietnamCompany(fiscalCountryCode) ? false : null;
}

export interface InvoiceButtonDisabledValues {
  readonly fiscalCountryCode: string | null | undefined;
  /** `this.currentOrder.lines[0]?.refunded_orderline_id?.order_id?.isToInvoice()`. */
  readonly firstLineRefundedOrderIsToInvoice: boolean | undefined;
}

/**
 * The `js_invoice` button's `t-att-disabled` expression
 * (components/payment_screen/payment_screen.xml:4-6): outside Vietnam an
 * invoice button is disabled when the first line refunds an invoiced order.
 */
export function invoiceButtonDisabled(values: InvoiceButtonDisabledValues): boolean | undefined {
  return !isVietnamCompany(values.fiscalCountryCode) && values.firstLineRefundedOrderIsToInvoice;
}
