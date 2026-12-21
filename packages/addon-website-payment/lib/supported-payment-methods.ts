// Payment snippet values: the pure part of
// /website_payment/snippet/supported_payment_methods.
// Source: Odoo 20 addons/website_payment/controllers/portal.py:15-64, the
// `_cast_as_int` helper of addons/payment/controllers/portal.py:515-527, and
// payment.method `_sort_by_display_order` / `_deduplicate_by_code`
// (addons/payment/models/payment_method.py:222-247, 263-273).

import { castAsInt } from './python-int';

/** The `payment.method` fields read while selecting the snippet methods. */
export interface PaymentMethodRecord {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly active: boolean;
  readonly sequence: number;
  /** `provider_id.sequence`; 0 when the method has no provider. */
  readonly providerSequence: number;
  /** `provider_id.name`; '' when the method has no provider. */
  readonly providerName: string;
  /** `brand_ids`; empty or absent when the method has no brands. */
  readonly brandIds?: readonly PaymentMethodRecord[];
}

/** Compare two strings by Unicode code point, as Python does. */
function compareCodePoints(left: string, right: string): number {
  const leftIterator = left[Symbol.iterator]();
  const rightIterator = right[Symbol.iterator]();
  for (;;) {
    const leftCharacter = leftIterator.next();
    const rightCharacter = rightIterator.next();
    if (leftCharacter.done && rightCharacter.done) return 0;
    if (leftCharacter.done) return -1;
    if (rightCharacter.done) return 1;
    const difference =
      (leftCharacter.value.codePointAt(0) ?? 0) - (rightCharacter.value.codePointAt(0) ?? 0);
    if (difference !== 0) return difference;
  }
}

/**
 * `_sort_by_display_order` (payment_method.py:263-273): provider sequence,
 * provider name, method sequence, method name. The sort is stable, like
 * Python's `sorted`.
 */
export function sortPaymentMethodsByDisplayOrder<T extends PaymentMethodRecord>(
  methods: readonly T[],
): T[] {
  return [...methods].sort(
    (left, right) =>
      left.providerSequence - right.providerSequence ||
      compareCodePoints(left.providerName, right.providerName) ||
      left.sequence - right.sequence ||
      compareCodePoints(left.name, right.name),
  );
}

/**
 * `_deduplicate_by_code` (payment_method.py:222-247): sort by display order,
 * then keep the first method of each code. The availability report logging is
 * addon-payment's.
 */
export function deduplicatePaymentMethodsByCode<T extends PaymentMethodRecord>(
  methods: readonly T[],
): T[] {
  const seen = new Set<string>();
  const deduplicated: T[] = [];
  for (const method of sortPaymentMethodsByDisplayOrder(methods)) {
    if (seen.has(method.code)) continue;
    seen.add(method.code);
    deduplicated.push(method);
  }
  return deduplicated;
}

/**
 * The `mapped` lambda of portal.py:43-46: for each active primary method, its
 * active brands when it has brands, otherwise the method itself.
 */
export function expandPrimaryPaymentMethods(
  methods: readonly PaymentMethodRecord[],
): PaymentMethodRecord[] {
  const expanded: PaymentMethodRecord[] = [];
  for (const method of methods) {
    if (!method.active) continue;
    const brands = method.brandIds ?? [];
    if (brands.length > 0) expanded.push(...brands.filter((brand) => brand.active));
    else expanded.push(method);
  }
  return expanded;
}

/** Input of `selectSupportedPaymentMethods`. */
export interface SupportedPaymentMethodsInput {
  /** `available_providers.primary_payment_method_ids`, already website-filtered. */
  readonly primaryPaymentMethods: readonly PaymentMethodRecord[];
  /** The raw `limit` query value, cast by `_cast_as_int` (portal.py:29). */
  readonly limit?: unknown;
}

/**
 * Select the payment methods of the snippet, in order.
 *
 * Odoo `get_supported_payment_methods` (portal.py:29, 43-48): cast the limit,
 * expand the active primary methods to their active brands (or themselves),
 * deduplicate by code, then take `[:limit]` with Python slice semantics. The
 * image URL and the JSON response are the caller's.
 */
export function selectSupportedPaymentMethods(
  input: SupportedPaymentMethodsInput,
): PaymentMethodRecord[] {
  const limit = castAsInt(input.limit);
  const methods = deduplicatePaymentMethodsByCode(
    expandPrimaryPaymentMethods(input.primaryPaymentMethods),
  );
  return limit === null ? methods : pythonHead(methods, limit);
}

/** Python `items[:limit]`: a negative limit drops items from the end. */
function pythonHead<T>(items: readonly T[], limit: number): T[] {
  if (limit >= 0) return items.slice(0, limit);
  return items.slice(0, Math.max(0, items.length + limit));
}

/**
 * The `Cache-Control` header of the snippet response (portal.py:54-60):
 * `no-cache` for internal users so editors see the latest methods, otherwise
 * a 7-day public cache with one extra day of stale revalidation.
 */
export function supportedPaymentMethodsCacheControl(isInternalUser: boolean): string {
  return isInternalUser ? 'no-cache' : 'public, max-age=604800, stale-while-revalidate=86400';
}
