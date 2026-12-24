// account_payment_custom/models/payment_provider.py
// (Odoo 20 @ 67611077d3ee). Recordsets, searches, env.ref and the report dict
// stay with the caller: these functions decide the provider code, the cron
// flag and the availability entries.

import { REPORT_REASONS_MAPPING } from './const';

/** The payment.provider fields the decisions read. */
export interface PaymentProviderRef {
  readonly id: bigint;
  /** `provider.code`; 'custom' for the two modes of this addon. */
  readonly code: string;
  /** `provider.custom_mode`; null is Odoo False. */
  readonly customMode: string | null;
}

/**
 * _get_code (:55-60): a custom wire transfer provider uses its mode as code.
 * Odoo starts from super()._get_code(), which is the plain code in payment.
 */
export function getProviderCode(provider: Pick<PaymentProviderRef, 'code' | 'customMode'>): string {
  if (provider.code === 'custom' && provider.customMode === 'wire_transfer') {
    return provider.customMode;
  }
  return provider.code;
}

/**
 * create (:14-20) and _toggle_confirm_wire_transfer_transactions_cron
 * (:22-37): is any provider a wire transfer one? Odoo asks
 * search_count([('custom_mode', '=', 'wire_transfer')], limit=1) on all
 * providers, so a non-empty input list gives the same answer.
 */
export function hasWireTransferProvider(
  providers: readonly Pick<PaymentProviderRef, 'customMode'>[],
): boolean {
  return providers.some((provider) => provider.customMode === 'wire_transfer');
}

/**
 * _toggle_confirm_wire_transfer_transactions_cron (:22-37): the cron's active
 * value is whether a wire transfer provider exists. Returns null when the
 * cron record is missing: Odoo then leaves the cron untouched.
 */
export function computeWireTransferCronActive(
  providers: readonly Pick<PaymentProviderRef, 'customMode'>[],
  options: { readonly cronExists?: boolean } = {},
): boolean | null {
  if (options.cronExists === false) {
    return null;
  }
  return hasWireTransferProvider(providers);
}

/** _setup_provider (:41-46) and _remove_provider (:48-53) toggle only for this mode. */
export function shouldToggleWireTransferCron(customMode: string | null | undefined): boolean {
  return customMode === 'wire_transfer';
}

/** One `add_to_report` entry; the report maps a record to these values. */
export interface ProviderAvailabilityEntry {
  readonly providerId: bigint;
  readonly available: boolean;
  readonly reason: string;
}

export interface AvailableProvidersResult {
  readonly providers: readonly PaymentProviderRef[];
  /** The entries Odoo would write into the report, in provider order. */
  readonly reportEntries: readonly ProviderAvailabilityEntry[];
}

/**
 * _find_available_providers (:62-76): for an invoice, pay-on-invoice providers
 * are removed and reported unavailable with the invoice reason. Odoo's
 * add_to_report mutates the report dict and does nothing when it is null;
 * this returns the entries so the caller can merge or drop them.
 */
export function filterAvailableProviders(
  providers: readonly PaymentProviderRef[],
  options: { readonly isInvoice: boolean },
): AvailableProvidersResult {
  if (!options.isInvoice) {
    return { providers, reportEntries: [] };
  }
  const available: PaymentProviderRef[] = [];
  const reportEntries: ProviderAvailabilityEntry[] = [];
  for (const provider of providers) {
    if (provider.customMode === 'pay_on_invoice') {
      reportEntries.push({
        providerId: provider.id,
        available: false,
        reason: REPORT_REASONS_MAPPING.unavailable_for_invoices,
      });
    } else {
      available.push(provider);
    }
  }
  return { providers: available, reportEntries };
}
