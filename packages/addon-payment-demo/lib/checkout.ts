// Pure port of the Odoo 20 payment_demo JavaScript decisions
// (static/src/interactions/). DOM reads and writes, RPC calls and redirects
// stay with the caller.
//
// Sources:
//   odoo-old/addons/payment_demo/static/src/interactions/payment_form.js:22-51
//   odoo-old/addons/payment_demo/static/src/interactions/express_checkout.js:28-81

import { isDemoProvider } from './provider';

/** What _prepareInlineForm does next (payment_form.js:22-30). */
export type InlineFormFlow = 'delegate' | 'token' | 'direct';

/**
 * _prepareInlineForm: delegate for another provider, do nothing for a token
 * flow, otherwise force the direct flow.
 */
export function prepareInlineFormFlow(providerCode: string, flow: string): InlineFormFlow {
  if (!isDemoProvider(providerCode)) return 'delegate';
  if (flow === 'token') return 'token';
  return 'direct';
}

/** _processDirectFlow (payment_form.js:45-51): whether the Demo mixin handles it. */
export function runsDemoDirectFlow(providerCode: string): boolean {
  return isDemoProvider(providerCode);
}

/** The express checkout shipping fields read from the modal (express_checkout.js:35-44). */
export interface ExpressShippingInfo {
  readonly name: string;
  readonly email: string;
  readonly street: string;
  readonly street2: string;
  readonly zip: string;
  readonly city: string;
  readonly country: string;
}

/** The fixed phone number of the express checkout addresses (express_checkout.js:38). */
export const DEMO_PHONE = '0123456789';

export type ExpressDeliveryAddress = ExpressShippingInfo & { readonly phone: string };

/** The shipping address sent to the update route (express_checkout.js:35-44). */
export function buildExpressDeliveryAddress(info: ExpressShippingInfo): ExpressDeliveryAddress {
  return {
    name: info.name,
    email: info.email,
    phone: DEMO_PHONE,
    street: info.street,
    street2: info.street2,
    zip: info.zip,
    city: info.city,
    country: info.country,
  };
}

export interface DemoAddress {
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly street: string;
  readonly street2: string;
  readonly country: string;
  readonly city: string;
  readonly zip: string;
}

/** The hard-coded billing address of the express checkout (express_checkout.js:66-75). */
export const DEMO_BILLING_ADDRESS: DemoAddress = Object.freeze({
  name: 'Demo User',
  email: 'demo@test.com',
  phone: DEMO_PHONE,
  street: 'Rue des Bourlottes 9',
  street2: '23',
  country: 'BE',
  city: 'Ramillies',
  zip: '1367',
});

/** The first delivery method id, or null when none is available (express_checkout.js:50-58). */
export function firstDeliveryMethodId(
  deliveryMethods: readonly { readonly id: string | number }[],
): number | null {
  if (deliveryMethods.length === 0) return null;
  return Number.parseInt(String(deliveryMethods[0].id), 10);
}

/** The validation dialog title (express_checkout.js:54). */
export const VALIDATION_ERROR_TITLE = 'Validation Error';

/** The validation dialog text when no delivery method is available (express_checkout.js:55). */
export const NO_DELIVERY_METHOD_ERROR = 'No delivery method is available.';

/** express_checkout.js:78-80: an errored express transaction is not processed. */
export function shouldProcessExpressPayment(processingValues: {
  readonly state?: string;
}): boolean {
  return processingValues.state !== 'error';
}
