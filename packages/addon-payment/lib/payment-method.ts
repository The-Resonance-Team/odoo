// `payment.method` pure behavior.
// Source: Odoo 20 addons/payment/models/payment_method.py.

import { addToReport, type AvailabilityReport } from './report';
import { REPORT_REASONS_MAPPING } from './tables/report-reasons';
import type { FeatureSupportLevel, UiWarning } from './payment-types';

/** The fields `_sort_by_display_order` reads (payment_method.py:263-282). */
export interface DisplayOrderFields {
  readonly providerSequence: number;
  readonly providerName: string;
  readonly sequence: number;
  readonly name: string;
}

/**
 * Sort payment methods by display order.
 *
 * Odoo `_sort_by_display_order` (payment_method.py:263-282): provider
 * sequence, provider name, payment method sequence, payment method name.
 * Python's sort is stable; so is Array.prototype.sort.
 */
export function sortByDisplayOrder<T extends DisplayOrderFields>(
  paymentMethods: readonly T[],
): T[] {
  return [...paymentMethods].sort(
    (left, right) =>
      left.providerSequence - right.providerSequence ||
      (left.providerName < right.providerName
        ? -1
        : left.providerName > right.providerName
          ? 1
          : 0) ||
      left.sequence - right.sequence ||
      (left.name < right.name ? -1 : left.name > right.name ? 1 : 0),
  );
}

/**
 * `_compute_is_primary` (payment_method.py:128-130): a method is primary
 * when it is not a brand of another method.
 */
export function computeIsPrimary(paymentMethod: {
  readonly primaryPaymentMethodId: number | null;
}): boolean {
  return !paymentMethod.primaryPaymentMethodId;
}

/**
 * `_search_is_primary` (payment_method.py:132-137): only `in` and
 * `not in` are supported, searching the primary field against `False`.
 * Odoo returns `NotImplemented` for any other operator; the port returns
 * `null`.
 */
export function searchIsPrimaryDomain(
  operator: string,
): readonly [string, 'in' | 'not in', readonly false[]] | null {
  if (operator !== 'in' && operator !== 'not in') return null;
  return ['primary_payment_method_id', operator, [false]];
}

/**
 * Sort then deduplicate payment methods by code, keeping the best-ranked
 * method of each code.
 *
 * Odoo `_deduplicate_by_code` (payment_method.py:222-261): the dropped
 * methods are logged in the report with the duplicate-code reason, and when
 * the report already has payment method entries they are re-sorted by
 * display order. The report is keyed by the caller's record objects.
 */
export function deduplicateByCode<T extends DisplayOrderFields & { readonly code: string }>(
  paymentMethods: readonly T[],
  report?: AvailabilityReport<T>,
): T[] {
  const sorted = sortByDisplayOrder(paymentMethods);
  const seenCodes = new Set<string>();
  const deduplicated: T[] = [];
  for (const paymentMethod of sorted) {
    if (seenCodes.has(paymentMethod.code)) continue;
    seenCodes.add(paymentMethod.code);
    deduplicated.push(paymentMethod);
  }

  addToReport(
    report,
    'paymentMethods',
    paymentMethods.filter((paymentMethod) => !deduplicated.includes(paymentMethod)),
    false,
    REPORT_REASONS_MAPPING.duplicate_code,
  );

  if (report?.paymentMethods) {
    const sortedEntries = sortByDisplayOrder([...report.paymentMethods.keys()]);
    report.paymentMethods = new Map(
      sortedEntries.map((paymentMethod) => [
        paymentMethod,
        report.paymentMethods?.get(paymentMethod) ?? { available: false, reason: '' },
      ]),
    );
  }
  return deduplicated;
}

/**
 * Warn before archiving a payment method or disabling its tokenization.
 *
 * Odoo `_onchange_warn_before_disabling_tokens` (payment_method.py:139-166):
 * the warning is only built when the method is archived or loses tokenization
 * support, and there are tokens registered with it or its brands (the caller
 * counts them). English source text; translation is presentation.
 */
export function warnBeforeDisablingTokens(options: {
  readonly active: boolean;
  readonly supportTokenization: boolean;
  readonly relatedTokenCount: number;
}): UiWarning | null {
  if (options.active && options.supportTokenization) return null;
  if (!options.relatedTokenCount) return null;
  return {
    title: 'Warning',
    message: `This action will also archive ${options.relatedTokenCount} tokens that are registered with this payment method.`,
  };
}

/**
 * The payment methods incompatible with manual capture.
 *
 * Odoo `_check_manual_capture_supported_by_provider`
 * (payment_method.py:168-186) and
 * `_check_manual_capture_supported_by_payment_methods`
 * (payment_provider.py:430-449) both look at active methods whose effective
 * support (a brand inherits its primary method's) is `none` while the
 * provider captures manually. The caller resolves the effective support and
 * passes `onlyPrimaryMethods` for the provider-side constraint.
 */
export function findIncompatibleManualCapturePaymentMethods(
  paymentMethods: readonly {
    readonly name: string;
    readonly active: boolean;
    readonly isPrimary: boolean;
    readonly effectiveSupportManualCapture: FeatureSupportLevel;
    readonly providerCaptureManually: boolean;
  }[],
  options: { readonly onlyPrimaryMethods?: boolean } = {},
): string[] {
  return paymentMethods
    .filter(
      (paymentMethod) =>
        paymentMethod.active &&
        (!options.onlyPrimaryMethods || paymentMethod.isPrimary) &&
        paymentMethod.effectiveSupportManualCapture === 'none' &&
        paymentMethod.providerCaptureManually,
    )
    .map((paymentMethod) => paymentMethod.name);
}

/**
 * `_unlink_if_not_default_payment_method` (payment_method.py:205-208):
 * the `unknown` method is the default one and cannot be deleted.
 */
export function canUnlinkPaymentMethod(code: string): boolean {
  return code !== 'unknown';
}

/**
 * `_can_return_content` (payment_method.py:210-220): payment method images
 * are readable by public users. Other fields fall back to the caller.
 */
export function canReturnPaymentMethodImage(fieldName: string | null | undefined): boolean {
  return fieldName === 'image' || fieldName === 'image_payment_form';
}

/**
 * Group primary payment method ids by provider.
 *
 * Odoo `_compute_primary_payment_method_ids` (payment_provider.py:253-272)
 * groups methods with no primary and code other than `unknown` by provider,
 * including archived ones. The map keeps first-seen provider order and the
 * input order of the methods.
 */
export function groupPrimaryPaymentMethodIds(
  paymentMethods: readonly {
    readonly id: number;
    readonly providerId: number;
    readonly primaryPaymentMethodId: number | null;
    readonly code: string;
  }[],
): Map<number, number[]> {
  const grouped = new Map<number, number[]>();
  for (const paymentMethod of paymentMethods) {
    if (paymentMethod.primaryPaymentMethodId || paymentMethod.code === 'unknown') continue;
    const providerMethods = grouped.get(paymentMethod.providerId) ?? [];
    providerMethods.push(paymentMethod.id);
    grouped.set(paymentMethod.providerId, providerMethods);
  }
  return grouped;
}
