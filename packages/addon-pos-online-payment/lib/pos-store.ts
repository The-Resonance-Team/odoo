// Pure port of the POS store patches in
// pos_online_payment/static/src/app/services/pos_store.js and
// static/src/overrides/pos_overrides/services/pos_store.js. The RPC, the bus,
// the model mutations and the order synchronization stay with the caller.

import { isCurrencyZero } from '@odoo/pkg-currency';

import { ONLINE_PAYMENT_TYPE } from './pos-models';

export interface OnlinePaymentServerLine {
  payment_method_id: number;
  amount: number;
}

/** The payload of `pos.order.get_and_set_online_payments_data`. */
export interface OnlinePaymentServerData {
  id: number;
  paid_order?: unknown;
  online_payments?: readonly OnlinePaymentServerLine[];
  amount_unpaid?: number;
  deleted?: boolean;
  modified_payment_lines?: boolean;
}

export interface PosStorePaymentLine {
  uuid: string;
  paymentMethodId: number;
  paymentMethodType?: string | null;
  amount: number;
  isSynced: boolean;
  status?: string | null;
}

export interface PosStoreOrder {
  id: number;
  paymentLines: readonly PosStorePaymentLine[];
}

export interface OnlinePaymentsSyncPlan {
  kind: 'paid' | 'deleted' | 'updated';
  /** The server data annotated with `isPaid` and possibly `modified_payment_lines`. */
  opData: OnlinePaymentServerData & { isPaid: boolean };
  /** Odoo only logs this; the plan still proceeds like the original. */
  wrongOrder: boolean;
  /** Lines the caller deletes from the order. */
  deleteLineUuids: string[];
  /**
   * Done lines absent from the server data: Odoo only removes them from the
   * payment-lines view (`this.paymentlines =`), it does not delete them.
   */
  missingDoneLineUuids: string[];
  createLines: { paymentMethodId: number; amount: number; status: 'done' }[];
  updateLines: { uuid: string; amount: number; status: 'done' }[];
  /** What the caller does with each online payment resolver. */
  resolveResolvers: 'paid' | 'done' | 'none';
}

/**
 * `processOnlinePaymentsDataFromServer` (`pos_store.js:45-137`): reconcile the
 * local payment lines with the server data. Returns null when there is no
 * data, like Odoo returning false. `rounding` is the POS currency rounding
 * used by `currency.isZero`.
 */
export function planOnlinePaymentsSync(
  order: PosStoreOrder,
  opData: OnlinePaymentServerData | null | undefined,
  rounding: number,
): OnlinePaymentsSyncPlan | null {
  if (!opData) return null;

  const wrongOrder = opData.id !== order.id;
  const isPaid = 'paid_order' in opData;
  const opDataResult: OnlinePaymentServerData & { isPaid: boolean } = { ...opData, isPaid };
  const deleteLineUuids: string[] = [];

  if (isPaid || (opData.online_payments?.length ?? 0) > 0) {
    for (const placeholder of order.paymentLines) {
      if (!placeholder.isSynced && placeholder.paymentMethodType === ONLINE_PAYMENT_TYPE) {
        deleteLineUuids.push(placeholder.uuid);
      }
    }
  }

  if (isPaid) {
    return {
      kind: 'paid',
      opData: opDataResult,
      wrongOrder,
      deleteLineUuids,
      missingDoneLineUuids: [],
      createLines: [],
      updateLines: [],
      resolveResolvers: 'paid',
    };
  }

  if (opData.deleted === true) {
    for (const line of order.paymentLines) {
      if (line.paymentMethodType === ONLINE_PAYMENT_TYPE) deleteLineUuids.push(line.uuid);
    }
    return {
      kind: 'deleted',
      opData: opDataResult,
      wrongOrder,
      deleteLineUuids,
      missingDoneLineUuids: [],
      createLines: [],
      updateLines: [],
      resolveResolvers: 'none',
    };
  }

  let newDoneOnlinePayment = false;
  const createLines: OnlinePaymentsSyncPlan['createLines'] = [];
  const updateLines: OnlinePaymentsSyncPlan['updateLines'] = [];
  const missingDoneLineUuids: string[] = [];
  const linesToUpdate = order.paymentLines.filter(
    (line) =>
      line.paymentMethodType === ONLINE_PAYMENT_TYPE &&
      (line.status === 'waiting' || line.status === 'done'),
  );

  for (const onlinePayment of opData.online_payments ?? []) {
    const matchingIndex = linesToUpdate.findIndex(
      (line) =>
        line.paymentMethodId === onlinePayment.payment_method_id &&
        isCurrencyZero(line.amount - onlinePayment.amount, rounding),
    );
    let line: PosStorePaymentLine | null = null;
    if (matchingIndex > -1) {
      line = linesToUpdate[matchingIndex];
      linesToUpdate.splice(matchingIndex, 1);
    }
    if (!line) {
      createLines.push({
        paymentMethodId: onlinePayment.payment_method_id,
        amount: onlinePayment.amount,
        status: 'done',
      });
    } else {
      updateLines.push({ uuid: line.uuid, amount: onlinePayment.amount, status: 'done' });
    }
    if ((line?.status ?? null) !== 'done') newDoneOnlinePayment = true;
  }

  for (const missingLine of linesToUpdate) {
    if (missingLine.status === 'done') missingDoneLineUuids.push(missingLine.uuid);
  }

  const modified =
    opData.modified_payment_lines === true ||
    createLines.length > 0 ||
    missingDoneLineUuids.length > 0;
  if (modified) opDataResult.modified_payment_lines = true;

  return {
    kind: 'updated',
    opData: opDataResult,
    wrongOrder,
    deleteLineUuids,
    missingDoneLineUuids,
    createLines,
    updateLines,
    resolveResolvers: newDoneOnlinePayment || modified ? 'done' : 'none',
  };
}

export interface ValidationSyncInput {
  isSynced: boolean;
  /** `getValidationOrderOptions(order).fastPaymentMethod?.type`. */
  fastPaymentMethodType?: string | null;
  /** Types of the order payment lines. */
  paymentMethodTypes: readonly (string | null | undefined)[];
}

/**
 * `validateOrder` override (`overrides/pos_store.js:6-20`): an unsynced order
 * with an online method (fast payment or line) is synchronized before the
 * normal validation.
 */
export function shouldSyncOrderBeforeValidation(input: ValidationSyncInput): boolean {
  return (
    !input.isSynced &&
    (input.fastPaymentMethodType === ONLINE_PAYMENT_TYPE ||
      input.paymentMethodTypes.includes(ONLINE_PAYMENT_TYPE))
  );
}
