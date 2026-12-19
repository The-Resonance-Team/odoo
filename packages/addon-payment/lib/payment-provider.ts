// `payment.provider` pure behavior.
// Source: Odoo 20 addons/payment/models/payment_provider.py.

import type { FeatureSupportLevel, UiWarning } from './payment-types';

/** The feature support fields and their base defaults. */
export interface FeatureSupport {
  readonly supportExpressCheckout: boolean | null;
  readonly supportManualCapture: 'full_only' | 'partial' | null;
  readonly supportRefund: FeatureSupportLevel;
  readonly supportTokenization: boolean | null;
}

/**
 * `_compute_feature_support_fields` (payment_provider.py:322-348): providers
 * start with no express checkout, manual capture or tokenization support, and
 * no refund support. A provider module overrides the compute to set its own.
 */
export function defaultFeatureSupport(): FeatureSupport {
  return {
    supportExpressCheckout: null,
    supportManualCapture: null,
    supportRefund: 'none',
    supportTokenization: null,
  };
}

/**
 * `_onchange_is_live_toggle_is_published` (payment_provider.py:384-389):
 * toggling live mode publishes or unpublishes the provider.
 */
export function onchangeIsLiveToggleIsPublished(isLive: boolean): boolean {
  return isLive;
}

/**
 * `_onchange_is_live_warn_before_disabling_tokens`
 * (payment_provider.py:391-408): warn when tokens are registered.
 */
export function warnBeforeDisablingProviderTokens(tokenCount: number): UiWarning | null {
  if (!tokenCount) return null;
  return {
    title: 'Warning',
    message: `This action will also archive ${tokenCount} tokens that are registered with this provider.`,
  };
}

/**
 * `_onchange_company_block_if_existing_transactions`
 * (payment_provider.py:410-428): changing the company of a provider with
 * existing transactions is refused.
 */
export function checkCompanyChange(options: {
  readonly originCompanyId: number | null;
  readonly companyId: number | null;
  readonly hasTransactions: boolean;
}): string | null {
  if (options.originCompanyId !== options.companyId && options.hasTransactions) {
    return 'You cannot change the company of a payment provider with existing transactions.';
  }
  return null;
}

/**
 * Find the required provider fields that are missing.
 *
 * Odoo `_check_required_if_provider` (payment_provider.py:481-505): a field
 * marked `required_if_provider='<code>'` is required on live providers with
 * that code. Odoo raises with the field descriptions; the port returns them
 * in field declaration order.
 */
export function findMissingRequiredProviderFields(
  providers: readonly {
    readonly code: string;
    readonly isLive: boolean;
    readonly values: Readonly<Record<string, unknown>>;
  }[],
  requiredFields: readonly {
    readonly name: string;
    readonly description: string;
    readonly requiredForProviderCode: string;
  }[],
): string[] {
  const missing: string[] = [];
  for (const field of requiredFields) {
    const isMissing = providers.some(
      (provider) =>
        provider.isLive &&
        provider.code === field.requiredForProviderCode &&
        !provider.values[field.name],
    );
    if (isMissing) missing.push(field.description);
  }
  return missing;
}

/**
 * Select the default payment methods to activate when a provider is
 * unarchived or installed.
 *
 * Odoo `_activate_default_pms` (payment_provider.py:514-527): among primary
 * methods compatible with manual capture (support other than `none` when the
 * provider captures manually), keep those whose code is a provider default,
 * then include their brands. Returns the methods in activation order:
 * primaries in input order, then brands in `allPaymentMethods` order.
 */
export function selectDefaultPaymentMethodsToActivate<
  T extends {
    readonly id: number;
    readonly code: string;
    readonly primaryPaymentMethodId: number | null;
    readonly supportManualCapture: FeatureSupportLevel;
  },
>(
  primaryPaymentMethods: readonly T[],
  allPaymentMethods: readonly T[],
  defaultCodes: ReadonlySet<string>,
  captureManually: boolean,
): T[] {
  const compatible = primaryPaymentMethods.filter(
    (paymentMethod) => paymentMethod.supportManualCapture !== 'none' || !captureManually,
  );
  const toActivate = compatible.filter((paymentMethod) => defaultCodes.has(paymentMethod.code));
  const activatedIds = new Set(toActivate.map((paymentMethod) => paymentMethod.id));
  const brands = allPaymentMethods.filter(
    (paymentMethod) =>
      paymentMethod.primaryPaymentMethodId !== null &&
      activatedIds.has(paymentMethod.primaryPaymentMethodId),
  );
  return [...toActivate, ...brands];
}

/** `_get_default_payment_method_codes` (payment_provider.py:529-538). */
export function getDefaultPaymentMethodCodes(): ReadonlySet<string> {
  return new Set<string>();
}

/**
 * `_compute_available_currency_ids` (payment_provider.py:351-364): the field
 * is only filled when the provider filters some currencies out; an empty
 * value means every currency is supported. Returns null in that case.
 */
export function computeAvailableCurrencyIds(
  supportedCurrencyIds: readonly number[],
  allCurrencyIds: readonly number[],
): number[] | null {
  const all = new Set(allCurrencyIds);
  const supported = new Set(supportedCurrencyIds);
  const isSubset = [...supported].every((id) => all.has(id));
  const isStrictSubset = isSubset && [...all].some((id) => !supported.has(id));
  return isStrictSubset ? [...supported] : null;
}

/** `_get_supported_currencies` base (payment_provider.py:366-381): all. */
export function getSupportedCurrencyIds(allCurrencyIds: readonly number[]): number[] {
  return [...allCurrencyIds];
}

/** `_get_provider_domain` (payment_provider.py:1192-1200). */
export function getProviderDomain(
  providerCode: string,
): readonly (readonly [string, string, string])[] {
  return [['code', '=', providerCode]];
}

/** `_get_removal_values` (payment_provider.py:1202-1219). */
export function getRemovalValues(): Record<string, unknown> {
  return {
    code: 'none',
    isLive: false,
    isPublished: false,
    redirectFormViewId: null,
    inlineFormViewId: null,
    tokenInlineFormViewId: null,
    expressCheckoutFormViewId: null,
  };
}

/** `_get_code` (payment_provider.py:1245-1254): the provider code field. */
export function getCode(provider: { readonly code: string }): string {
  return provider.code;
}

/**
 * `_get_pm_from_code` (payment_provider.py:1256-1278): resolve a
 * provider-specific code through the generic-to-specific mapping (inverted),
 * then keep the matching payment methods.
 */
export function getPaymentMethodsFromCode<T extends { readonly code: string }>(
  paymentMethods: readonly T[],
  genericCode: string,
  mapping?: Readonly<Record<string, string>>,
): T[] {
  const specificToGeneric = new Map(
    Object.entries(mapping ?? {}).map(([generic, specific]) => [specific, generic]),
  );
  const resolvedCode = specificToGeneric.get(genericCode) ?? genericCode;
  return paymentMethods.filter((paymentMethod) => paymentMethod.code === resolvedCode);
}

/** `action_add_payment_method` (payment_provider.py:625-637). */
export function buildAddPaymentMethodAction(providerId: number): Record<string, unknown> {
  return {
    type: 'ir.actions.act_window',
    res_model: 'payment.method',
    view_mode: 'form',
    context: {
      default_provider_id: providerId,
      default_sequence: 1,
      default_active: true,
    },
    target: 'new',
  };
}

/** `action_view_payment_transactions` (payment_provider.py:647-655). */
export function buildViewPaymentTransactionsAction(providerId: number): Record<string, unknown> {
  return {
    type: 'ir.actions.act_window',
    name: 'Payment History',
    res_model: 'payment.transaction',
    view_mode: 'list,form',
    context: { create: false, search_default_provider_id: providerId },
  };
}

/** `action_view_payment_tokens` (payment_provider.py:657-668). */
export function buildViewPaymentTokensAction(tokenIds: readonly number[]): Record<string, unknown> {
  return {
    type: 'ir.actions.act_window',
    name: 'Payment Tokens',
    res_model: 'payment.token',
    view_mode: 'list,form',
    domain: [['id', 'in', [...tokenIds]]],
    context: { create: false },
  };
}

/**
 * `_unlink_except_master_data` (payment_provider.py:561-576): a provider with
 * an XML id cannot be deleted, except for exported ids.
 */
export function checkProviderDeletable(
  providerName: string,
  externalId: string | null | undefined,
): string | null {
  if (externalId && !externalId.startsWith('__export__')) {
    return `You cannot delete the payment provider ${providerName}; archive or uninstall it instead.`;
  }
  return null;
}

/** `action_reset_credentials` (payment_provider.py:602-611). */
export function buildResetValues(
  specificValues: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return { isPublished: false, ...specificValues };
}

/**
 * `_toggle_post_processing_cron` decision (payment_provider.py:1222-1243): the
 * cron stays active while an installed (or installing) provider, or a
 * provider without a module, exists.
 */
export function shouldKeepPostProcessingCronActive(
  providers: readonly { readonly moduleState: string | null }[],
): boolean {
  return providers.some(
    (provider) =>
      provider.moduleState === 'installed' ||
      provider.moduleState === 'to install' ||
      provider.moduleState === null,
  );
}
