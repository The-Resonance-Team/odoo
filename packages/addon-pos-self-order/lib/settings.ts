// Pure res.config.settings decisions: onchanges, actions and kiosk/pricelist behavior.
// Sources: odoo-old/addons/pos_self_order/models/res_config_settings.py:26-105,207-226.
// Related fields, views, spreadsheet/zip execution and ORM writes stay with the caller.

import { SelfOrderValidationError } from './errors';
import type { SelfOrderingMode, SelfOrderingServiceMode } from './selections';

/** `_onchange_default_user` (:26-33). */
export function checkSettingsDefaultUserOnchange(input: {
  readonly hasUser: boolean;
  readonly mode: SelfOrderingMode;
  readonly isPosUser: boolean;
  readonly isPosManager: boolean;
}): void {
  if (input.hasUser && input.mode === 'mobile' && !input.isPosUser && !input.isPosManager) {
    throw new SelfOrderValidationError('The user must be a POS user');
  }
}

/** `_onchange_pos_self_order_service_mode` (:35-40). */
export function applyServiceModeOnchange(input: {
  readonly serviceMode: SelfOrderingServiceMode;
  readonly payAfter: 'meal' | 'each';
}): 'meal' | 'each' {
  if (input.serviceMode === 'counter') return 'each';
  if (input.serviceMode === 'dynamic_qr') return 'meal';
  return input.payAfter;
}

/** `_onchange_pos_self_order_kiosk_default_language` (:42-47). */
export function syncKioskDefaultLanguage(input: {
  readonly defaultLanguageId: number | false | null;
  readonly availableLanguageIds: readonly number[];
}): {
  readonly defaultLanguageId: number | false;
  readonly availableLanguageIds: readonly number[];
} {
  let available = [...input.availableLanguageIds];
  let defaultId = input.defaultLanguageId || false;
  if (defaultId && !available.includes(defaultId)) available = [...available, defaultId];
  if (!defaultId && available.length > 0) defaultId = available[0]!;
  return { defaultLanguageId: defaultId, availableLanguageIds: available };
}

export interface SettingsPaymentMethod {
  readonly id: number;
  readonly type: string;
  readonly paymentProvider: string | false | null;
}

export interface KioskSettingsState {
  readonly mode: SelfOrderingMode;
  readonly modulePosRestaurant: boolean;
  readonly currentConfigMode: SelfOrderingMode;
  readonly serviceMode: SelfOrderingServiceMode;
  readonly payAfter: 'meal' | 'each';
  readonly paymentMethods: readonly SettingsPaymentMethod[];
}

/** `_onchange_pos_self_order_kiosk` (:49-62). */
export function applyKioskModeOnchange(state: KioskSettingsState): {
  readonly useKioskMode: boolean;
  readonly modulePosRestaurant: boolean;
  readonly serviceMode: SelfOrderingServiceMode;
  readonly payAfter: 'meal' | 'each';
  readonly paymentMethods: readonly SettingsPaymentMethod[];
} {
  if (state.mode === 'kiosk') {
    return {
      useKioskMode: true,
      modulePosRestaurant: false,
      serviceMode: state.serviceMode,
      payAfter: 'each',
      paymentMethods: state.paymentMethods,
    };
  }
  const serviceMode = !state.modulePosRestaurant ? 'counter' : state.serviceMode;
  const removingCash =
    state.currentConfigMode === 'kiosk'
      ? state.paymentMethods.filter(
          (method) => !(method.type === 'cash' && !method.paymentProvider),
        )
      : state.paymentMethods;
  return {
    useKioskMode: false,
    modulePosRestaurant: state.modulePosRestaurant,
    serviceMode,
    payAfter: state.payAfter,
    paymentMethods: removingCash,
  };
}

/** `_onchange_pos_self_order_pay_after` (:64-72). */
export function applyPayAfterModeOnchange(input: {
  readonly payAfter: 'meal' | 'each';
  readonly mode: SelfOrderingMode;
  readonly serviceMode: SelfOrderingServiceMode;
}): 'meal' | 'each' {
  if (input.payAfter === 'meal' && input.mode === 'kiosk') {
    throw new SelfOrderValidationError('Only pay after each is available with kiosk mode.');
  }
  if (input.serviceMode === 'counter' && input.mode === 'mobile') return 'each';
  if (input.serviceMode === 'dynamic_qr' && input.mode === 'mobile') return 'meal';
  return input.payAfter;
}

/** `custom_link_action` (:74-81). */
export function customLinkAction(configId: number) {
  return {
    type: 'ir.actions.act_window',
    res_model: 'pos_self_order.custom_link',
    views: [[false, 'list']],
    domain: ['|', ['pos_config_ids', 'in', configId], ['pos_config_ids', '=', false]],
  };
}

/** `pos_close_ui` (:207-213). */
export function posCloseUiTarget(input: {
  readonly mode: SelfOrderingMode;
  readonly contextPosConfigId?: number | null;
}): { readonly closeKioskSession: boolean; readonly configId: number | null } {
  if (input.mode === 'kiosk' && input.contextPosConfigId) {
    return { closeKioskSession: true, configId: input.contextPosConfigId };
  }
  return { closeKioskSession: false, configId: null };
}

/** `_compute_pos_pricelist_id` kiosk currency restriction (:219-226). */
export function posPricelistCurrencyRestriction(input: {
  readonly mode: SelfOrderingMode;
  readonly journalCurrencyId?: number | false | null;
  readonly companyCurrencyId: number;
}): { readonly restrictCurrency: boolean; readonly currencyId: number } {
  const currencyId = input.journalCurrencyId || input.companyCurrencyId;
  return { restrictCurrency: input.mode === 'kiosk', currencyId };
}
