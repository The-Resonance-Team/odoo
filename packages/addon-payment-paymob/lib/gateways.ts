// Pure port of payment_paymob/payment_provider.py gateway synchronization.
//
// Source: odoo-old/addons/payment_paymob/models/payment_provider.py (Odoo 20 @
// 67611077d3ee). Recordsets and API calls stay in the caller: these functions
// take the Paymob gateway objects and return the matched gateways or the
// integration renames Odoo would send.

import { PAYMENT_METHODS_MAPPING } from './const';

/** The subset of one Paymob gateway object used by the addon. */
export interface PaymobGateway {
  readonly id: number | string;
  /** ISO 8601 string, as returned by the Paymob integrations API. */
  readonly created_at: string;
  readonly integration_name?: string | null;
  readonly gateway_type?: string | null;
  readonly integration_type?: string | null;
  readonly is_auth?: boolean | null;
  readonly installments?: boolean | null;
}

/** One integration rename the sync action would send to Paymob. */
export interface IntegrationUpdate {
  readonly id: number | string;
  readonly integrationName: string;
}

/** Query parameters of the integrations list request (:100-107). */
export interface IntegrationListParams {
  readonly is_plugin: string;
  readonly page_size: number;
  readonly is_deprecated: string;
  readonly is_standalone: string;
  readonly is_live: boolean;
}

/** The client action returned by the sync action (:110-139). */
export interface SyncNotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'warning' | 'success';
    readonly title: string;
    readonly message: string;
  };
}

/**
 * `action_sync_paymob_payment_methods` (:96-139), request part: the
 * parameters of the integrations list call.
 */
export function buildIntegrationListParams(isLive: boolean): IntegrationListParams {
  return {
    is_plugin: 'true',
    page_size: 500,
    is_deprecated: 'false',
    is_standalone: 'false',
    is_live: isLive,
  };
}

/**
 * `action_sync_paymob_payment_methods` (:96-139), display part: the
 * notification action, warning when some active primary methods were not
 * matched on the Paymob account, success otherwise.
 */
export function getSyncNotification(
  matchedCount: number,
  activePrimaryCount: number,
): SyncNotificationAction {
  if (matchedCount < activePrimaryCount) {
    return {
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'warning',
        title: 'Payment methods not found',
        message: 'Not all enabled payment methods were found on your account.',
      },
    };
  }
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'success',
      title: 'Successfully synchronized with Paymob',
      message: 'Payment methods have been successfully set up!',
    },
  };
}

/**
 * Python `datetime.fromisoformat` strictness for the sort key (:154-158):
 * an unparseable date raises instead of silently sorting as zero.
 */
function parseGatewayDate(value: string): number {
  const time = Date.parse(value);
  if (Number.isNaN(time)) {
    throw new Error(`Invalid Paymob gateway created_at: ${value}`);
  }
  return time;
}

/**
 * `_match_paymob_payment_methods` (:142-187): newest gateways first, skip
 * Apple/Google Pay, skip card gateways that are saved-card (moto) or
 * authorize/capture, and keep at most one gateway per available method code.
 * `availablePaymentMethodCodes` is `primary_payment_method_ids.filtered("active").mapped("code")`.
 */
export function matchPaymobPaymentMethods(
  gateways: readonly PaymobGateway[],
  availablePaymentMethodCodes: readonly string[],
): PaymobGateway[] {
  const available = [...availablePaymentMethodCodes];
  // Parse every date before sorting: Python's key function runs for each item.
  const sorted = [...gateways]
    .map((gateway) => ({ gateway, time: parseGatewayDate(gateway.created_at) }))
    .sort((left, right) => right.time - left.time)
    .map(({ gateway }) => gateway);
  const matched: PaymobGateway[] = [];
  for (const gateway of sorted) {
    if (available.length === 0) break; // Every available method is matched.
    const integrationName = (gateway.integration_name ?? '').toLowerCase();
    if (integrationName.includes('apple') || integrationName.includes('google')) {
      continue; // Apple Pay and Google Pay are not supported at the moment.
    }
    const paymentMethodCode =
      gateway.gateway_type == null ? undefined : PAYMENT_METHODS_MAPPING[gateway.gateway_type];
    if (
      paymentMethodCode === 'card' &&
      // Tokenization and manual capture are not supported at the moment.
      (gateway.integration_type === 'moto' || gateway.is_auth)
    ) {
      continue;
    }
    if (paymentMethodCode !== undefined && available.includes(paymentMethodCode)) {
      matched.push(gateway);
      available.splice(available.indexOf(paymentMethodCode), 1);
    }
  }
  return matched;
}

/**
 * `_update_payment_method_integration_names` (:190-212), decision part: the
 * integration renames to send. A card gateway with installments becomes
 * 'installments_eg' only when that payment method exists
 * (`_get_pm_from_code`), otherwise it is skipped. The PUT request stays in
 * the caller.
 */
export function buildIntegrationUpdatePlan(
  matchedGateways: readonly PaymobGateway[],
  options: { readonly isLive: boolean; readonly hasInstallmentsPaymentMethod: boolean },
): IntegrationUpdate[] {
  const environment = options.isLive ? 'live' : 'test';
  const plan: IntegrationUpdate[] = [];
  for (const gateway of matchedGateways) {
    const gatewayType = gateway.gateway_type ?? '';
    let paymentMethodCode = PAYMENT_METHODS_MAPPING[gatewayType];
    if (paymentMethodCode === undefined) {
      throw new Error(`Unknown Paymob gateway type: ${gatewayType}`);
    }
    if (paymentMethodCode === 'card' && gateway.installments) {
      if (!options.hasInstallmentsPaymentMethod) continue;
      paymentMethodCode = 'installments_eg';
    }
    plan.push({
      id: gateway.id,
      integrationName: `${paymentMethodCode.replaceAll('_', '')}${environment}`,
    });
  }
  return plan;
}
