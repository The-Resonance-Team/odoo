// Constants of Odoo 20 payment_iyzico.
// Source: odoo-old/addons/payment_iyzico/const.py, data/*.xml,
// views/payment_provider_views.xml and models/payment_provider.py
// (Odoo 20 @ 67611077d3ee). Records, views and storage stay in Odoo.

/** payment.provider code added by the addon (models/payment_provider.py:14). */
export const PROVIDER_CODE = 'iyzico';

/** Label of the added provider code selection (models/payment_provider.py:14). */
export const PROVIDER_NAME = 'Iyzico';

/** const.py:3. */
export const PAYMENT_RETURN_ROUTE = '/payment/iyzico/return';

/** const.py:4. */
export const WEBHOOK_ROUTE = '/payment/iyzico/webhook';

/** const.py:7: the currencies supported by Iyzico, in ISO 4217 format. */
export const SUPPORTED_CURRENCIES: readonly string[] = Object.freeze([
  'CHF',
  'EUR',
  'GBP',
  'IRR',
  'NOK',
  'RUB',
  'TRY',
  'USD',
]);

/** const.py:10: the codes of the default primary payment methods to activate. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/** const.py:13: generic payment method code to Iyzico code. */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  amex: 'american_express',
  mastercard: 'master_card',
});

/** const.py:17-25: transaction state to Iyzico payment statuses. */
export interface PaymentStatusMapping {
  readonly pending: readonly string[];
  readonly done: readonly string[];
  readonly error: readonly string[];
}

export const PAYMENT_STATUS_MAPPING: PaymentStatusMapping = Object.freeze({
  pending: Object.freeze([
    'INIT_THREEDS',
    'CALLBACK_THREEDS',
    'INIT_BANK_TRANSFER',
    'INIT_CREDIT',
    'PENDING_CREDIT',
  ]),
  done: Object.freeze(['SUCCESS']),
  error: Object.freeze(['FAILURE']),
});

/** data/payment_provider_data.xml: the redirect form of the provider. */
export const REDIRECT_FORM_VIEW = 'payment.generic_redirect_form';

/** One payment.method record of data/payment_method_data.xml. */
export interface PaymentMethodDefinition {
  readonly code: string;
  readonly name: string;
  /** The sequence stored by the data; payment.method defaults to 1000 (payment_method.py:20). */
  readonly sequence: number;
  /** primary_payment_method_id code, null for a primary method. */
  readonly primaryCode: string | null;
}

/** data/payment_method_data.xml, in record order. */
export const PAYMENT_METHOD_DEFINITIONS: readonly PaymentMethodDefinition[] = Object.freeze([
  { code: 'bank_transfer', name: 'Bank Transfer', sequence: 1000, primaryCode: null },
  { code: 'card', name: 'Card', sequence: 10, primaryCode: null },
  { code: 'amex', name: 'American Express', sequence: 1000, primaryCode: 'card' },
  { code: 'mastercard', name: 'MasterCard', sequence: 50, primaryCode: 'card' },
  { code: 'troy', name: 'Troy', sequence: 1000, primaryCode: 'card' },
  { code: 'visa', name: 'VISA', sequence: 50, primaryCode: 'card' },
]);

/** One credential field of the provider form (payment_provider.py:16-24, views). */
export interface CredentialField {
  readonly name: string;
  readonly label: string;
  /** required_if_provider value. */
  readonly requiredIfProvider: string;
  /** The view marks the field required when the provider is in live mode. */
  readonly requiredWhenLive: boolean;
  readonly copy: boolean;
  /** groups attribute, null when the field has none. */
  readonly groups: string | null;
  /** The view widget, null for the default one. */
  readonly widget: string | null;
}

/** The provider credential fields, in declaration order. */
export const CREDENTIAL_FIELDS: readonly CredentialField[] = Object.freeze([
  {
    name: 'iyzico_key_id',
    label: 'Iyzico API Key',
    requiredIfProvider: PROVIDER_CODE,
    requiredWhenLive: true,
    copy: false,
    groups: null,
    widget: null,
  },
  {
    name: 'iyzico_key_secret',
    label: 'Iyzico Secret Key',
    requiredIfProvider: PROVIDER_CODE,
    requiredWhenLive: true,
    copy: false,
    groups: 'base.group_system',
    widget: 'password',
  },
]);
