// Alerts carried by records that inherit `website.checkout.alert.mixin`.
// Odoo 20 source:
// odoo-old/addons/website_sale/models/website_checkout_alert_mixin.py:16-59.

/** Severity levels, from the most to the least severe. */
export type CheckoutAlertLevel = 'danger' | 'warning' | 'info';

/** One alert entry: a level, the customer message and any extra payload. */
export interface CheckoutAlert {
  readonly level: CheckoutAlertLevel;
  readonly message: string;
  readonly [key: string]: unknown;
}

/**
 * Insertion sequences of `_add_alert` (:31): `danger` sorts first, then
 * `warning`, then `info`.
 */
export const CHECKOUT_ALERT_LEVEL_SEQUENCE: Readonly<Record<CheckoutAlertLevel, number>> = {
  danger: 0,
  warning: 500,
  info: 1000,
};

function alertSequence(alert: CheckoutAlert): number {
  return CHECKOUT_ALERT_LEVEL_SEQUENCE[alert.level] ?? CHECKOUT_ALERT_LEVEL_SEQUENCE.info;
}

/**
 * `_add_alert` (:34-44): insert the alert in severity order at the position
 * `bisect.bisect_right` returns, i.e. after the alerts of the same level.
 * Returns a new list; Odoo writes the list back on the record.
 */
export function addCheckoutAlert(
  alerts: readonly CheckoutAlert[] | false | null | undefined,
  level: CheckoutAlertLevel,
  message: string,
  extra: Readonly<Record<string, unknown>> = {},
): CheckoutAlert[] {
  const next = [...(alerts || [])];
  const sequence = CHECKOUT_ALERT_LEVEL_SEQUENCE[level];
  let index = 0;
  while (index < next.length && alertSequence(next[index]) <= sequence) index += 1;
  next.splice(index, 0, { level, message, ...extra });
  return next;
}

/** `_get_alerts` (:46-48): the record's alerts, an empty list when unset. */
export function getCheckoutAlerts(
  alerts: readonly CheckoutAlert[] | false | null | undefined,
): CheckoutAlert[] {
  return alerts ? [...alerts] : [];
}

/** `_join_alert_messages` (:50-53): all messages joined by a blank line. */
export function joinCheckoutAlertMessages(
  records: readonly (readonly CheckoutAlert[] | false | null | undefined)[],
): string {
  return records
    .flatMap((alerts) => getCheckoutAlerts(alerts))
    .map((alert) => alert.message)
    .join('\n\n');
}

/** `_get_max_alert_level` (:55-59): the first alert's level, `info` by default. */
export function getMaxCheckoutAlertLevel(
  alerts: readonly CheckoutAlert[] | false | null | undefined,
): CheckoutAlertLevel {
  const [first] = getCheckoutAlerts(alerts);
  return first?.level ?? 'info';
}

/** `_clear_alerts` (:61-62): the value Odoo writes to empty the field. */
export function clearCheckoutAlerts(): false {
  return false;
}
