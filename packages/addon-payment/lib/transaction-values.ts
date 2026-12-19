// `payment.transaction` value and view helpers.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:179-212
// (compute methods), :597-690 (`_get_processing_values` and the specific
// values hooks), :1435-1443 (`_post_process`), :1540-1565 (messages),
// :1567-1597 (`_notify_status`), :1444-1460 (`_get_last`).

import type { TransactionOperation, TransactionState } from './payment-types';

/**
 * `_compute_primary_payment_method_id`
 * (payment_transaction.py:179-181): a brand resolves to its primary method.
 */
export function computePrimaryPaymentMethodId(paymentMethod: {
  readonly id: number;
  readonly primaryPaymentMethodId: number | null;
}): number {
  return paymentMethod.primaryPaymentMethodId ?? paymentMethod.id;
}

export interface ProcessingValuesInput {
  readonly providerId: number;
  readonly providerCode: string;
  readonly reference: string;
  readonly amount: number;
  readonly currencyId: number;
  readonly partnerId: number;
  readonly tokenize: boolean;
  readonly operation: TransactionOperation | null;
  readonly state: TransactionState;
  readonly stateMessage: string | null;
}

export interface ProcessingValuesHooks {
  /** `_get_specific_processing_values` override. */
  readonly specificProcessingValues?: (
    values: Readonly<Record<string, unknown>>,
  ) => Record<string, unknown>;
  /** Whether a redirect form view exists on the provider. */
  readonly hasRedirectForm?: boolean;
  /** `_get_specific_rendering_values` override. */
  readonly specificRenderingValues?: (
    values: Readonly<Record<string, unknown>>,
  ) => Record<string, unknown>;
  /** Renders the redirect form (QWeb in Odoo); the caller supplies it. */
  readonly renderRedirectForm?: (values: Readonly<Record<string, unknown>>) => string;
}

/**
 * Build the processing values of a transaction.
 *
 * Odoo `_get_processing_values` (payment_transaction.py:599-654): the generic
 * values, provider-specific values, then for redirect and validation flows
 * with a redirect form the rendered HTML, and finally the state and message,
 * which are read last because the hooks may have updated them.
 */
export function buildProcessingValues(
  input: ProcessingValuesInput,
  hooks: ProcessingValuesHooks = {},
): Record<string, unknown> {
  const values: Record<string, unknown> = {
    provider_id: input.providerId,
    provider_code: input.providerCode,
    reference: input.reference,
    amount: input.amount,
    currency_id: input.currencyId,
    partner_id: input.partnerId,
    should_tokenize: input.tokenize,
  };
  Object.assign(values, hooks.specificProcessingValues?.(values) ?? {});

  if (
    (input.operation === 'online_redirect' || input.operation === 'validation') &&
    hooks.hasRedirectForm
  ) {
    const renderingValues = hooks.specificRenderingValues?.(values) ?? {};
    values.redirect_form_html = hooks.renderRedirectForm?.(renderingValues) ?? '';
  }

  values.state = input.state;
  values.state_message = input.stateMessage;
  return values;
}

/** `_get_specific_processing_values` base (payment_transaction.py:656-668). */
export function defaultSpecificProcessingValues(): Record<string, unknown> {
  return {};
}

/** `_get_specific_rendering_values` base (payment_transaction.py:670-681). */
export function defaultSpecificRenderingValues(): Record<string, unknown> {
  return {};
}

/** `_get_mandate_values` base (payment_transaction.py:683-695). */
export function defaultMandateValues(): Record<string, unknown> {
  return {};
}

/** `_get_line_items` base (payment_transaction.py:697-720): none. */
export function defaultLineItems(): Record<string, unknown> {
  return {};
}

/** The status payload sent to the client (`_notify_status`, :1567-1597). */
export interface StatusNotification {
  readonly reference: string;
  readonly provider_code: string;
  readonly state: TransactionState;
  readonly landing_route: string | null;
}

export function buildStatusNotification(transaction: {
  readonly reference: string;
  readonly providerCode: string;
  readonly state: TransactionState;
  readonly landingRoute: string | null;
}): StatusNotification {
  return {
    reference: transaction.reference,
    provider_code: transaction.providerCode,
    state: transaction.state,
    landing_route: transaction.landingRoute,
  };
}

/**
 * `_get_last` (payment_transaction.py:1549-1555): the first non-draft
 * transaction in `_order` (`id desc`), i.e. the highest id, or undefined.
 */
export function getLastTransaction<
  T extends { readonly id: number; readonly state: TransactionState },
>(transactions: readonly T[]): T | undefined {
  let last: T | undefined;
  for (const transaction of transactions) {
    if (transaction.state === 'draft') continue;
    if (!last || transaction.id > last.id) last = transaction;
  }
  return last;
}

/**
 * `_post_process` base (payment_transaction.py:1368-1378): the generic
 * post-processing only flags the transaction. Returns a copy.
 */
export function postProcessDefault<T extends { readonly isPostProcessed: boolean }>(
  transaction: T,
): T {
  return { ...transaction, isPostProcessed: true };
}
