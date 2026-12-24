// Constants and selection maps of Odoo 20 `payment_worldline`.
// Source: odoo-old/addons/payment_worldline/const.py and
// models/payment_provider.py (pinned 67611077d3ee). No ORM or database.

/** The provider code of this addon (`payment_provider.py` code selection). */
export const PROVIDER_CODE = 'worldline';

/** The provider code selection entry (`payment_provider.py`). */
export const PROVIDER_SELECTION = {
  worldline: { label: 'Worldline', ondelete: 'set default' },
} as const;

export interface ProviderField {
  readonly name: string;
  /** The field label. */
  readonly string: string;
  /** `required_if_provider`: the provider code that makes the field required. */
  readonly requiredIfProvider: string | null;
  readonly copy: boolean;
  /** The group allowed to read the field, if restricted. */
  readonly groups: string | null;
}

/** The `payment.provider` credential fields. */
export const PROVIDER_FIELDS: readonly ProviderField[] = [
  {
    name: 'worldline_pspid',
    string: 'Worldline PSPID',
    requiredIfProvider: 'worldline',
    copy: false,
    groups: null,
  },
  {
    name: 'worldline_api_key',
    string: 'Worldline API Key',
    requiredIfProvider: 'worldline',
    copy: false,
    groups: null,
  },
  {
    name: 'worldline_api_secret',
    string: 'Worldline API Secret',
    requiredIfProvider: 'worldline',
    copy: false,
    groups: 'base.group_system',
  },
  {
    name: 'worldline_webhook_key',
    string: 'Worldline Webhook Key',
    requiredIfProvider: 'worldline',
    copy: false,
    groups: null,
  },
  {
    name: 'worldline_webhook_secret',
    string: 'Worldline Webhook Secret',
    requiredIfProvider: 'worldline',
    copy: false,
    groups: 'base.group_system',
  },
];

/** The `payment.provider` defaults of `data/payment_provider_data.xml`. */
export const PROVIDER_DEFAULTS = {
  code: 'worldline',
  allowTokenization: true,
  redirectFormView: 'payment.generic_redirect_form',
} as const;

/** `const.DEFAULT_PAYMENT_METHOD_CODES`: the primary methods to activate. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/** `const.PAYMENT_METHODS_MAPPING`: generic method code to Worldline product id. */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, number>> = {
  alipay_plus: 5405,
  amex: 2,
  bancontact: 3012,
  bizum: 5001,
  cartes_bancaires: 130,
  cofidis: 5129,
  diners: 132,
  discover: 128,
  eps: 5406,
  floa_bank: 5139,
  ideal: 809,
  jcb: 125,
  klarna: 3301,
  maestro: 117,
  mastercard: 3,
  mbway: 5908,
  multibanco: 5500,
  p24: 3124,
  paypal: 840,
  post_finance_pay: 3203,
  twint: 5407,
  upi: 56,
  visa: 1,
  wechat_pay: 5404,
  wero: 900,
};

/** `const.REDIRECT_PAYMENT_METHODS`: methods that redirect to a third party. */
export const REDIRECT_PAYMENT_METHODS: ReadonlySet<string> = new Set([
  'alipay_plus',
  'bizum',
  'cofidis',
  'eps',
  'floa_bank',
  'ideal',
  'klarna',
  'mbway',
  'multibanco',
  'p24',
  'paypal',
  'post_finance_pay',
  'twint',
  'wechat_pay',
  'wero',
]);

/** `const.PAYMENT_STATUS_MAPPING`: transaction state to Worldline statuses. */
export const PAYMENT_STATUS_MAPPING = {
  pending: [
    'CREATED',
    'REDIRECTED',
    'AUTHORIZATION_REQUESTED',
    'PENDING_CAPTURE',
    'CAPTURE_REQUESTED',
  ],
  done: ['CAPTURED'],
  cancel: ['CANCELLED'],
  declined: ['REJECTED', 'REJECTED_CAPTURE'],
} as const;

export type PaymentStatusGroup = keyof typeof PAYMENT_STATUS_MAPPING;

/** `const.VALID_RESPONSE_CODES`: response codes Worldline handled. */
export const VALID_RESPONSE_CODES: Readonly<Record<number, string>> = {
  200: 'Successful',
  201: 'Created',
  402: 'Payment Rejected',
};

/** The Worldline API host when the provider is live (`payment_provider.py`). */
export const LIVE_API_URL = 'https://payment.direct.worldline-solutions.com';

/** The Worldline API host when the provider is in test mode. */
export const TEST_API_URL = 'https://payment.preprod.direct.worldline-solutions.com';

/** The return route (`controllers/main.py` `_return_url`). */
export const RETURN_URL = '/payment/worldline/return';

/** The webhook route (`controllers/main.py` `_webhook_url`). */
export const WEBHOOK_URL = '/payment/worldline/webhook';

/** Worldline's merchantReference limit (`payment_transaction.py`). */
export const MAX_REFERENCE_LENGTH = 30;

/** The singularized prefix used when a reference is too long. */
export const REFERENCE_PREFIX = 'WL';
