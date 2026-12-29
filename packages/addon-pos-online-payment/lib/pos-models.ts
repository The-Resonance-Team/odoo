// Pure port of the POS front-end model patches in
// pos_online_payment/static/src/app/models/{pos_order,pos_payment}.js.
// The model classes, the ORM serialization and the base getters stay with the
// caller.

export const ONLINE_PAYMENT_TYPE = 'online';

export interface PosPaymentLineLike {
  uuid: string;
  isSynced: boolean;
  paymentMethodType?: string | null;
  paymentMethodCustomerRequired?: boolean | null;
}

/** `serializeForORM`'s selection (`pos_order.js:6-19`): unsynced online lines are not sent. */
export function unsyncedOnlinePaymentUuids(payments: readonly PosPaymentLineLike[]): string[] {
  return payments
    .filter((payment) => !payment.isSynced && payment.paymentMethodType === ONLINE_PAYMENT_TYPE)
    .map((payment) => payment.uuid);
}

/**
 * The serialized filter itself: drop every command whose last value carries one
 * of the uuids. Odoo leaves the list untouched when there is nothing to drop.
 */
export function filterSerializedPaymentCommands<T extends readonly unknown[]>(
  commands: readonly T[] | undefined,
  onlinePaymentUuids: readonly string[],
): T[] | undefined {
  if (!commands) return undefined;
  if (onlinePaymentUuids.length === 0) return [...commands];
  const online = new Set(onlinePaymentUuids);
  return commands.filter((command) => {
    const last = command.at(-1) as { uuid?: string } | null | undefined;
    return !last || !last.uuid || !online.has(last.uuid);
  });
}

/** `paymentsRequireCustomer` (`pos_order.js:24-30`). */
export function paymentsRequireCustomer(
  payments: readonly PosPaymentLineLike[] | undefined,
): boolean {
  return (payments ?? []).some(
    (payment) =>
      payment.paymentMethodType === ONLINE_PAYMENT_TYPE &&
      payment.paymentMethodCustomerRequired === true,
  );
}

/** `isCustomerRequired` (`pos_order.js:20-23`): a customer also for online payments that need one. */
export function isCustomerRequired(
  baseRequired: boolean,
  partnerId: number | null | undefined,
  payments: readonly PosPaymentLineLike[] | undefined,
): boolean {
  return baseRequired || (!partnerId && paymentsRequireCustomer(payments));
}

/** `canBeAdjusted` (`pos_payment.js:6-11`): an online line is never adjusted. */
export function canBeAdjusted(
  paymentMethodType: string | null | undefined,
  baseCanBeAdjusted: boolean,
): boolean {
  return paymentMethodType === ONLINE_PAYMENT_TYPE ? false : baseCanBeAdjusted;
}

/**
 * `payment_lines.xml`: the delete button is hidden on a line that has an
 * online accounting payment (the addon's payment_lines unit test).
 */
export function canDeletePaymentLine(onlineAccountPaymentId?: number | null | false): boolean {
  return !onlineAccountPaymentId;
}

/** `currency` (`pos_payment.js:13-19`): an online line shows the config currency. */
export function paymentCurrency<T>(
  paymentMethodType: string | null | undefined,
  configCurrency: T,
  baseCurrency: T,
): T {
  return paymentMethodType === ONLINE_PAYMENT_TYPE ? configCurrency : baseCurrency;
}
