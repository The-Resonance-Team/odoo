// Pure port of the account_check_printing print decisions.
//
// Source: odoo-old/addons/account_check_printing/models/account_payment.py
// (`print_checks`, `do_print_checks`) and account_journal.py (Odoo 20 @
// 67611077d3ee). Posting, the report action and the wizard stay in the caller.

export interface PrintablePayment {
  readonly id: number;
  readonly paymentMethodCode: string | null;
  readonly isSent: boolean;
  readonly journalId: number;
  readonly state: string;
}

export type PrintChecksPlan =
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'wizard';
      readonly paymentIds: readonly number[];
      readonly nextCheckNumber: string;
    }
  | {
      readonly kind: 'redirect';
      readonly message: string;
      readonly buttonLabel: string;
      readonly postDraftIds: readonly number[];
    }
  | {
      readonly kind: 'print';
      readonly layout: string;
      readonly paymentIds: readonly number[];
      readonly postDraftIds: readonly number[];
    };

export type PaymentSelection =
  | { readonly kind: 'valid'; readonly payments: PrintablePayment[] }
  | { readonly kind: 'error'; readonly message: string };

/**
 * `print_checks` (:151-160): payments must use the check printing method and
 * not be sent yet, and a batch must share one bank journal.
 */
export function selectPaymentsToPrint(payments: readonly PrintablePayment[]): PaymentSelection {
  const valid = payments.filter(
    (payment) => payment.paymentMethodCode === 'check_printing' && !payment.isSent,
  );
  if (valid.length === 0) {
    return {
      kind: 'error',
      message:
        "Payments to print as a checks must have 'Check' selected as payment method and " +
        'not have already been reconciled',
    };
  }
  if (valid.some((payment) => payment.journalId !== valid[0].journalId)) {
    return {
      kind: 'error',
      message:
        'In order to print multiple checks at once, they must belong to the same bank journal.',
    };
  }
  return { kind: 'valid', payments: valid };
}

/**
 * `print_checks` (:171-178): the first pre-numbered check is the last used
 * number plus one, keeping its width. A missing number starts at 1.
 */
export function computeNextPreNumberedCheckNumber(lastCheckNumber: string | null): string {
  const last = lastCheckNumber ?? '';
  return String(Number(last || 0) + 1).padStart(last.length, '0');
}

/**
 * `do_print_checks` (:198-203): the journal layout wins over the company one;
 * a missing or disabled layout is a redirect to the settings.
 */
export function resolveCheckLayout(
  journalLayout: string | null,
  companyLayout: string | null,
):
  | { readonly kind: 'ok'; readonly layout: string }
  | { readonly kind: 'redirect'; readonly message: string; readonly buttonLabel: string } {
  const layout = journalLayout || companyLayout;
  if (!layout || layout === 'disabled') {
    return {
      kind: 'redirect',
      message:
        "You have to choose a check layout. For this, go in Invoicing/Accounting Settings, search for 'Checks layout' and set one.",
      buttonLabel: 'Go to the configuration panel',
    };
  }
  return { kind: 'ok', layout };
}

/**
 * `print_checks` (:151-192) and `do_print_checks` (:198-209) as one plan.
 * Without manual sequencing Odoo opens the pre-numbered checks wizard; with
 * it, draft payments are posted and the checks printed.
 */
export function planPrintChecks(input: {
  readonly payments: readonly PrintablePayment[];
  readonly manualSequencing: boolean;
  readonly lastCheckNumber: string | null;
  readonly journalLayout: string | null;
  readonly companyLayout: string | null;
}): PrintChecksPlan {
  const selection = selectPaymentsToPrint(input.payments);
  if (selection.kind === 'error') {
    return { kind: 'error', message: selection.message };
  }
  const valid = selection.payments;
  if (!input.manualSequencing) {
    return {
      kind: 'wizard',
      paymentIds: valid.map((payment) => payment.id),
      nextCheckNumber: computeNextPreNumberedCheckNumber(input.lastCheckNumber),
    };
  }
  const postDraftIds = valid
    .filter((payment) => payment.state === 'draft')
    .map((payment) => payment.id);
  const layout = resolveCheckLayout(input.journalLayout, input.companyLayout);
  if (layout.kind === 'redirect') {
    return { ...layout, postDraftIds };
  }
  return {
    kind: 'print',
    layout: layout.layout,
    paymentIds: valid.map((payment) => payment.id),
    postDraftIds,
  };
}
