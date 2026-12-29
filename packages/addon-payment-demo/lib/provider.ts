// Pure port of the Odoo 20 payment_demo provider decisions
// (models/payment_provider.py) and the default method codes (const.py). The
// ORM field declarations, the compute/constraint wiring and the provider
// setup hooks stay with the caller.
//
// Sources:
//   odoo-old/addons/payment_demo/const.py:4
//   odoo-old/addons/payment_demo/models/payment_provider.py:12-40

/** The Demo provider code (payment_provider.py:12). */
export const DEMO_PROVIDER_CODE = 'demo';

/** The Demo provider label (payment_provider.py:12). */
export const DEMO_PROVIDER_LABEL = 'Demo';

/** const.py:4: the codes of the default primary payment methods to activate. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set([DEMO_PROVIDER_CODE]);

/** The constraint message (payment_provider.py:31). */
export const DEMO_PROVIDER_LIVE_ERROR = 'Demo providers must never be set in live mode.';

/** The values _compute_feature_support_fields forces on Demo providers (:19-24). */
export interface DemoProviderFeatureSupport {
  readonly supportExpressCheckout: true;
  readonly supportManualCapture: 'partial';
  readonly supportRefund: 'partial';
  readonly supportTokenization: true;
}

export const DEMO_PROVIDER_FEATURE_SUPPORT: DemoProviderFeatureSupport = Object.freeze({
  supportExpressCheckout: true,
  supportManualCapture: 'partial',
  supportRefund: 'partial',
  supportTokenization: true,
});

/** Whether a provider code is the Demo provider. */
export function isDemoProvider(providerCode: string): boolean {
  return providerCode === DEMO_PROVIDER_CODE;
}

/**
 * _compute_feature_support_fields (:16-24): the values to write on a Demo
 * provider, or null when the base compute keeps its own values.
 */
export function demoFeatureSupport(providerCode: string): DemoProviderFeatureSupport | null {
  return isDemoProvider(providerCode) ? DEMO_PROVIDER_FEATURE_SUPPORT : null;
}

/** _check_demo_is_not_live (:28-31): whether the constraint raises. */
export function demoProviderMustNotBeLive(providerCode: string, isLive: boolean): boolean {
  return isDemoProvider(providerCode) && isLive;
}

/**
 * _get_default_payment_method_codes (:35-40): the Demo method codes, or null
 * to defer to the base implementation.
 */
export function defaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> | null {
  return isDemoProvider(providerCode) ? DEFAULT_PAYMENT_METHOD_CODES : null;
}
