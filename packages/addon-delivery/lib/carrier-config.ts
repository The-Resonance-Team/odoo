// Pure ports of delivery.carrier computes, toggles and onchanges.
// Source: odoo-old/addons/delivery/models/delivery_carrier.py (pinned
// 67611077d3ee):
//   _compute_can_generate_return         :216-219
//   _compute_supports_cash_on_delivery   :221-224
//   _compute_supports_shipping_insurance :226-229
//   toggle_prod_environment             :231-233
//   toggle_debug                        :235-237
//   install_more_provider               :239-256
//   _onchange_integration_level         :350-353
//   _onchange_can_generate_return        :355-358
//   _onchange_return_label_on_delivery   :360-363
//   _onchange_country_ids               :365-371
//   write                               :373-376
//   _compute_delivery_currency_id       :625-630
// Field writes and translated texts stay in the caller.

/** The provider apps the install-more-provider action hides (:243). */
export const DELIVERY_PROVIDER_EXCLUDE_APPS = [
  'delivery_barcode',
  'delivery_stock_picking_batch',
  'delivery_iot',
] as const;

/**
 * _compute_can_generate_return (:216-219): always False in the base addon;
 * the delivery_* provider modules override it.
 */
export function computeCanGenerateReturn(): false {
  return false;
}

/** _compute_supports_cash_on_delivery (:221-224): only the two built-in providers. */
export function computeSupportsCashOnDelivery(
  deliveryType: string | false | null | undefined,
): boolean {
  return deliveryType === 'base_on_rule' || deliveryType === 'fixed';
}

/**
 * _compute_supports_shipping_insurance (:226-229): always False in the base
 * addon; the delivery_* provider modules override it.
 */
export function computeSupportsShippingInsurance(): false {
  return false;
}

/** toggle_prod_environment (:231-233): the assigned value is the negation. */
export function toggleProdEnvironment(prodEnvironment: boolean): boolean {
  return !prodEnvironment;
}

/** toggle_debug (:235-237): the assigned value is the negation. */
export function toggleDebug(debugLogging: boolean): boolean {
  return !debugLogging;
}

export interface InstallMoreProviderAction {
  readonly name: string;
  readonly res_model: 'ir.module.module';
  readonly view_mode: 'kanban,list';
  readonly views: readonly (readonly [bigint, 'kanban' | 'list'])[];
  readonly domain: readonly (readonly [string, string, unknown])[];
  readonly type: 'ir.actions.act_window';
  readonly help: string;
}

/**
 * install_more_provider (:239-256): the module action listing delivery_*
 * providers except the excluded ones. View ids, the translated name and help
 * are caller-supplied.
 */
export function buildInstallMoreProviderAction(input: {
  readonly name: string;
  readonly kanbanViewId: bigint;
  readonly listViewId: bigint;
  readonly help: string;
}): InstallMoreProviderAction {
  return {
    name: input.name,
    res_model: 'ir.module.module',
    view_mode: 'kanban,list',
    views: [
      [input.kanbanViewId, 'kanban'],
      [input.listViewId, 'list'],
    ],
    domain: [
      ['name', '=like', 'delivery_%'],
      ['name', 'not in', DELIVERY_PROVIDER_EXCLUDE_APPS],
    ],
    type: 'ir.actions.act_window',
    help: input.help,
  };
}

/** _onchange_integration_level (:350-353): Get Rate forces the estimated policy. */
export function onchangeIntegrationLevel(input: {
  readonly integrationLevel: string | false | null;
  readonly invoicePolicy: string;
}): string {
  return input.integrationLevel === 'rate' ? 'estimated' : input.invoicePolicy;
}

/** _onchange_can_generate_return (:355-358): no return generation, no return label. */
export function onchangeCanGenerateReturn(input: {
  readonly canGenerateReturn: boolean;
  readonly returnLabelOnDelivery: boolean;
}): boolean {
  return input.canGenerateReturn ? input.returnLabelOnDelivery : false;
}

/** _onchange_return_label_on_delivery (:360-363): no return label, no portal access. */
export function onchangeReturnLabelOnDelivery(input: {
  readonly returnLabelOnDelivery: boolean;
  readonly getReturnLabelFromPortal: boolean;
}): boolean {
  return input.returnLabelOnDelivery ? input.getReturnLabelFromPortal : false;
}

export interface CountryOnchangeState {
  /** The state id stored on the carrier. */
  readonly id: bigint;
  /** state._origin.id, the id Odoo compares with the selected countries' states. */
  readonly originId: bigint;
}

export interface CountryOnchangeInput {
  readonly countryIds: readonly bigint[];
  readonly stateIds: readonly CountryOnchangeState[];
  /** country_ids.state_ids.ids. */
  readonly countryStateIds: readonly bigint[];
}

export interface CountryOnchangeResult {
  readonly stateIds: readonly bigint[];
  /** Odoo assigns [Command.clear()] to zip_prefix_ids when no country is selected. */
  readonly clearZipPrefixes: boolean;
}

/** _onchange_country_ids (:365-371): drop states outside the selected countries and clear zip prefixes without countries. */
export function onchangeCountryIds(input: CountryOnchangeInput): CountryOnchangeResult {
  const stateIds = input.stateIds
    .filter((state) => input.countryStateIds.includes(state.originId))
    .map((state) => state.id);
  return { stateIds, clearZipPrefixes: input.countryIds.length === 0 };
}

/** write (:373-376): changing the provider resets the cash-on-delivery allowance. */
export function planDeliveryTypeWrite<T extends Record<string, unknown>>(
  vals: T,
): T & { readonly allow_cash_on_delivery?: false } {
  if (!('delivery_type' in vals)) return vals;
  return { ...vals, allow_cash_on_delivery: false };
}

/**
 * _compute_delivery_currency_id (:625-630): the wizard currency from the
 * context. A missing value browses to the empty recordset, i.e. False.
 */
export function computeDeliveryCurrencyId(wizardCurrencyId?: bigint | null): bigint | null {
  return wizardCurrencyId ?? null;
}
