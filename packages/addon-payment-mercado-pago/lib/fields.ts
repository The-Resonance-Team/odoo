// Field declarations of payment_mercado_pago reduced to their pure
// metadata (payment_provider.py:24-50, payment_token.py:6-10). Storage,
// compute/inverse wiring and view attributes stay with the caller.

import { SUPPORTED_COUNTRIES } from './const';

export type FieldType = 'char' | 'datetime' | 'many2one';

/** One Odoo field declaration, with Odoo's keyword names kept as data. */
export interface FieldSpec {
  readonly name: string;
  readonly type: FieldType;
  readonly string?: string;
  readonly help?: string;
  readonly comodel?: string;
  readonly copy?: boolean;
  readonly groups?: string;
  readonly requiredIfProvider?: string;
  readonly inverse?: string;
  readonly domain?: readonly (readonly [string, string, readonly string[]])[];
  readonly readonly?: boolean;
}

/** The `code` selection entry added by the addon (payment_provider.py:24-26). */
export const PROVIDER_CODE_SELECTION = {
  value: 'mercado_pago',
  label: 'Mercado Pago',
  ondelete: 'set default',
} as const;

/** payment.provider fields (payment_provider.py:27-50). */
export const PAYMENT_PROVIDER_FIELDS: readonly FieldSpec[] = [
  {
    name: 'mercado_pago_account_country_id',
    type: 'many2one',
    string: 'Mercado Pago Account Country',
    help:
      'The country of the Mercado Pago account. The currency will be updated to match the' +
      ' country of the Mercado Pago account.',
    comodel: 'res.country',
    inverse: '_inverse_mercado_pago_account_country_id',
    domain: [['code', 'in', SUPPORTED_COUNTRIES]],
    requiredIfProvider: 'mercado_pago',
    copy: false,
  },
  {
    name: 'mercado_pago_access_token',
    type: 'char',
    string: 'Mercado Pago Access Token',
    copy: false,
    groups: 'base.group_system',
  },
  {
    name: 'mercado_pago_access_token_expiry',
    type: 'datetime',
    string: 'Mercado Pago Access Token Expiry',
    copy: false,
    groups: 'base.group_system',
  },
  {
    name: 'mercado_pago_refresh_token',
    type: 'char',
    string: 'Mercado Pago Refresh Token',
    copy: false,
    groups: 'base.group_system',
  },
  {
    name: 'mercado_pago_public_key',
    type: 'char',
    string: 'Mercado Pago Public Key',
    copy: false,
    groups: 'base.group_system',
  },
];

/** payment.token field (payment_token.py:6-10). */
export const PAYMENT_TOKEN_FIELDS: readonly FieldSpec[] = [
  { name: 'mercado_pago_customer_id', type: 'char', readonly: true },
];
