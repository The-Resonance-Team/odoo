// Odoo 20 source: addons/pos_bancontact_pay/const.py (pinned 67611077d3ee).

export const API_URLS = {
  production: {
    merchant: 'https://merchant.api.bancontact.net',
    jwks: 'https://jwks.bancontact.net',
    qrcode: 'https://qrcodegenerator.api.bancontact.net/qrcode',
  },
  preprod: {
    merchant: 'https://merchant.api.preprod.bancontact.net',
    jwks: 'https://jwks.preprod.bancontact.net',
    qrcode: 'https://qrcodegenerator.api.preprod.bancontact.net/qrcode',
  },
} as const;

export type BancontactEnvironment = keyof typeof API_URLS;
export type BancontactApiTarget = keyof (typeof API_URLS)['production'];

export const SUPPORTED_CURRENCIES = ['EUR'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const ISS_KEY = 'https://payconiq.com/iss';
export const ISS_VALUE = 'Payconiq';
export const IAT_KEY = 'https://payconiq.com/iat';
export const JTI_KEY = 'https://payconiq.com/jti';
export const PATH_KEY = 'https://payconiq.com/path';
export const SUB_KEY = 'https://payconiq.com/sub';

export const JWKS_TTL_HOURS = 12;
export const MAX_SKEW_SECONDS = 60;

export const LOG_PREFIX = '[BANCONTACT]';

export const PAYMENT_PROVIDER = 'bancontact_pay';
export const PAYMENT_PROVIDER_LABEL = 'Bancontact Pay';

export const BANCONTACT_USAGES = ['display', 'sticker'] as const;
export type BancontactUsage = (typeof BANCONTACT_USAGES)[number];

export const DEFAULT_BANCONTACT_USAGE: BancontactUsage = 'display';

export const WEBHOOK_FINAL_STATUSES = [
  'SUCCEEDED',
  'AUTHORIZATION_FAILED',
  'FAILED',
  'EXPIRED',
  'CANCELLED',
] as const;
export type BancontactWebhookStatus = (typeof WEBHOOK_FINAL_STATUSES)[number];
