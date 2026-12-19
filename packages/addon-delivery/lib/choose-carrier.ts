// Pure ports of the choose.delivery.carrier wizard decisions.
// Source: odoo-old/addons/delivery/wizard/choose_delivery_carrier.py (pinned
// 67611077d3ee):
//   _onchange_carrier_id        :45-47
//   _onchange_total_weight      :49-53
//   _onchange_order_id          :55-72
//   _compute_invoicing_message  :74-77
//   _compute_available_carrier  :79-89
//   _compute_show_delivery_rates_button :91-94
//   _set_delivery_vals          :96-102
//   _handle_delivery_vals       :104-108
//   update_price                :110-121
//   _get_carrier_delivery_rate  :123-139
//   _retrieve_delivery_rate     :141-151
//   button_confirm              :153-158
//   get_wizard_carrier_rate     :160-163
// Recordset reads and writes stay in the caller.

/** The carrier.rate_shipment result the wizard reads. */
export interface DeliveryRateValues {
  readonly success: boolean;
  readonly price: number;
  readonly carrier_price?: number;
  readonly error_message?: string | false;
  readonly warning_message?: string | false;
  readonly no_rate?: boolean;
}

/** The delivery values the wizard stores. */
export interface DeliveryVals {
  readonly delivery_message?: string | false;
  readonly delivery_price?: number;
  readonly display_price?: number;
  readonly no_rate?: boolean;
  readonly error_message?: string;
}

/** The three wizard fields _set_delivery_vals writes. */
export interface DeliveryValsState {
  readonly deliveryMessage?: string | false | null;
  readonly deliveryPrice?: number | null;
  readonly displayPrice?: number | null;
}

/** _compute_show_delivery_rates_button (:91-94): more than one available carrier. */
export function computeShowDeliveryRatesButton(availableCarrierCount: number): boolean {
  return availableCarrierCount > 1;
}

/** _compute_invoicing_message (:74-77): always empty in the base addon. */
export function computeInvoicingMessage(): string {
  return '';
}

/**
 * _compute_available_carrier (:79-89): with a partner, only the carriers that
 * pass available_carriers; otherwise every company carrier. The caller
 * supplies the company-filtered carrier ids.
 */
export function computeAvailableCarrierIds(input: {
  readonly partnerPresent: boolean;
  readonly companyCarrierIds: readonly bigint[];
  readonly availableCarrierIds: readonly bigint[];
}): readonly bigint[] {
  return input.partnerPresent ? input.availableCarrierIds : input.companyCarrierIds;
}

/** _set_delivery_vals (:96-102): only a result carrying display_price updates the fields. */
export function setDeliveryVals(
  current: DeliveryValsState,
  deliveryVals: DeliveryVals,
): DeliveryValsState {
  if (!('display_price' in deliveryVals)) return current;
  return {
    deliveryMessage: deliveryVals.delivery_message,
    deliveryPrice: deliveryVals.delivery_price,
    displayPrice: deliveryVals.display_price,
  };
}

/** _handle_delivery_vals (:104-108): an error message raises, otherwise the values are set. */
export function handleDeliveryVals(
  current: DeliveryValsState,
  deliveryVals: DeliveryVals,
): DeliveryValsState {
  if (deliveryVals.error_message) throw new Error(deliveryVals.error_message);
  return setDeliveryVals(current, deliveryVals);
}

/** _get_carrier_delivery_rate (:123-139): map a rate result, turning a raised error into an error message. */
export function computeCarrierDeliveryRate(getRate: () => DeliveryRateValues): DeliveryVals {
  try {
    const values = getRate();
    if (values.success) {
      return {
        delivery_message: values.warning_message ?? false,
        delivery_price: values.price,
        display_price: values.carrier_price,
        no_rate: values.no_rate ?? false,
      };
    }
    return { error_message: values.error_message || '' };
  } catch (error) {
    return { error_message: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * _retrieve_delivery_rate (:141-151): stored carrier prices for the carrier
 * win; otherwise a carrier is rated live. The result is handled, so an error
 * raises.
 */
export function retrieveDeliveryRate(input: {
  readonly carrierPrices?: Record<string, DeliveryVals> | null;
  readonly carrierId?: bigint | null;
  readonly getRate: () => DeliveryVals;
}): DeliveryValsState {
  let deliveryVals: DeliveryVals = {};
  if (!input.carrierPrices) {
    if (input.carrierId != null) deliveryVals = input.getRate();
  } else {
    deliveryVals = input.carrierPrices[String(input.carrierId)] ?? {};
  }
  return handleDeliveryVals({}, deliveryVals);
}

/** planOnchangeOrderId: the _onchange_order_id (:55-72) decision and warning. */
export interface OnchangeOrderIdResult {
  readonly vals: DeliveryValsState;
  readonly warning: {
    readonly title: string;
    readonly message: string;
    readonly type: 'notification';
  } | null;
}

export function planOnchangeOrderId(input: {
  readonly carrierId?: bigint | null;
  readonly carrierName: string;
  readonly deliverySet: boolean;
  readonly deliveryType?: string | null;
  readonly current: DeliveryValsState;
  readonly getRate: () => DeliveryVals;
}): OnchangeOrderIdResult | null {
  if (
    input.carrierId == null ||
    !input.deliverySet ||
    input.deliveryType === 'fixed' ||
    input.deliveryType === 'base_on_rule'
  ) {
    return null;
  }
  const deliveryVals = input.getRate();
  const vals = setDeliveryVals(input.current, deliveryVals);
  const message = deliveryVals.error_message;
  return {
    vals,
    warning: message
      ? { title: `${input.carrierName} Error`, message, type: 'notification' }
      : null,
  };
}

/** update_price (:110-121): handle the fresh rate, then reopen the wizard with it as context. */
export function planUpdatePrice(input: {
  readonly wizardId: bigint;
  readonly current: DeliveryValsState;
  readonly deliveryVals: DeliveryVals;
}): {
  readonly vals: DeliveryValsState;
  readonly action: {
    readonly name: string;
    readonly type: 'ir.actions.act_window';
    readonly view_mode: 'form';
    readonly res_model: 'choose.delivery.carrier';
    readonly res_id: bigint;
    readonly target: 'new';
    readonly context: DeliveryVals;
  };
} {
  const vals = handleDeliveryVals(input.current, input.deliveryVals);
  return {
    vals,
    action: {
      name: 'Add a delivery method',
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_model: 'choose.delivery.carrier',
      res_id: input.wizardId,
      target: 'new',
      context: input.deliveryVals,
    },
  };
}

/** _onchange_total_weight (:49-53): dumped prices are dropped, then the carrier is rated again. */
export function planOnchangeTotalWeight(input: {
  readonly carrierId?: bigint | null;
  readonly getRate: () => DeliveryVals;
}): {
  readonly carrierPrices: null;
  readonly carrierPricesDumped: null;
  readonly vals: DeliveryValsState;
} {
  const deliveryVals: DeliveryVals = input.carrierId != null ? input.getRate() : {};
  return {
    carrierPrices: null,
    carrierPricesDumped: null,
    vals: handleDeliveryVals({}, deliveryVals),
  };
}

/** button_confirm (:153-158): the delivery line to set and the order values to write. */
export function planButtonConfirm(input: {
  readonly carrierId: bigint;
  readonly deliveryPrice: number;
  readonly deliveryMessage?: string | false;
}): {
  readonly setDeliveryLine: { readonly carrierId: bigint; readonly amount: number };
  readonly write: {
    readonly recompute_delivery_price: false;
    readonly delivery_message?: string | false;
  };
} {
  return {
    setDeliveryLine: { carrierId: input.carrierId, amount: input.deliveryPrice },
    write: { recompute_delivery_price: false, delivery_message: input.deliveryMessage },
  };
}

/** get_wizard_carrier_rate (:160-163): rate one carrier through the same mapping. */
export function getWizardCarrierRate(getRate: () => DeliveryRateValues): DeliveryVals {
  return computeCarrierDeliveryRate(getRate);
}
