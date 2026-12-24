// Field metadata declared by `payment_flutterwave` on `payment.provider` and
// `payment.token` (models/payment_provider.py:17-37, models/payment_token.py:9-11).

export interface ProviderKeyFieldSpec {
  readonly name: string;
  readonly requiredIfProvider: boolean;
  readonly copy: boolean;
  readonly groups: readonly string[];
  readonly help?: string;
}

export const PROVIDER_KEY_FIELDS: readonly ProviderKeyFieldSpec[] = [
  {
    name: 'flutterwave_public_key',
    requiredIfProvider: true,
    copy: false,
    groups: [],
    help: 'The key solely used to identify the account with Flutterwave.',
  },
  {
    name: 'flutterwave_secret_key',
    requiredIfProvider: true,
    copy: false,
    groups: ['base.group_system'],
  },
  {
    name: 'flutterwave_webhook_secret',
    requiredIfProvider: true,
    copy: false,
    groups: ['base.group_system'],
  },
];

export interface TokenFieldSpec {
  readonly name: string;
  readonly isReadonly: boolean;
  readonly help: string;
}

export const TOKEN_FIELDS: readonly TokenFieldSpec[] = [
  {
    name: 'flutterwave_customer_email',
    isReadonly: true,
    help: 'The email of the customer at the time the token was created.',
  },
];
