// `payment.transaction` create values.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:241-299
// (`create`, `_get_specific_create_values`).

import { formatPartnerAddress } from './partner-values';
import { computeReference } from './reference';

/** The `res.partner` fields duplicated on the transaction at creation. */
export interface TransactionPartnerValues {
  readonly name?: string | null;
  /** `partner.parent_id.name`, the fallback when the partner has no name. */
  readonly parentName?: string | null;
  readonly lang?: string | null;
  /** `email_normalize_all(partner.email)`, a mail helper the caller runs. */
  readonly normalizedEmails?: readonly string[];
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly stateId?: number | null;
  readonly countryId?: number | null;
  readonly phone?: string | null;
}

export interface BuildTransactionCreateValuesOptions {
  /** The values passed to create; `reference` and `provider_id` are read. */
  readonly values: Readonly<Record<string, unknown>>;
  readonly provider: { readonly code: string; readonly isLive: boolean };
  readonly partner: TransactionPartnerValues;
  readonly existingReferences: readonly string[];
  readonly now: Date;
  /** The provider's `_compute_reference_prefix` override. */
  readonly computeReferencePrefix?: (
    separator: string,
    values: Readonly<Record<string, unknown>>,
  ) => string;
  /** The provider's `_get_specific_create_values` override. */
  readonly specificCreateValues?: (
    providerCode: string,
    values: Readonly<Record<string, unknown>>,
  ) => Record<string, unknown>;
}

/**
 * Build the values of a transaction `create`.
 *
 * Odoo `create` (payment_transaction.py:241-299): a missing reference is
 * computed from the provider code and the values, `is_live` is copied from
 * the provider, partner values are duplicated (name with parent fallback,
 * language, first normalized email, one-line address, zip, city, state,
 * country, phone), and provider-specific values are merged last. Odoo uses
 * `False` for empty many2one ids; the port uses `null`.
 */
export function buildTransactionCreateValues(
  options: BuildTransactionCreateValuesOptions,
): Record<string, unknown> {
  const values: Record<string, unknown> = { ...options.values };
  if (!values.reference) {
    values.reference = computeReference({
      prefix: typeof values.prefix === 'string' ? values.prefix : null,
      existingReferences: options.existingReferences,
      // Odoo only computes the prefix from the values when no custom prefix
      // was passed.
      prefixFromValues: values.prefix ? '' : (options.computeReferencePrefix?.('-', values) ?? ''),
      now: options.now,
    });
  }
  values.is_live = options.provider.isLive;

  const partner = options.partner;
  const emails = partner.normalizedEmails ?? [];
  Object.assign(values, {
    partner_name: partner.name || partner.parentName,
    partner_lang: partner.lang,
    partner_email: emails[0] ?? null,
    partner_address: formatPartnerAddress(partner.street, partner.street2),
    partner_zip: partner.zip,
    partner_city: partner.city,
    partner_state_id: partner.stateId ?? null,
    partner_country_id: partner.countryId ?? null,
    partner_phone: partner.phone,
  });

  Object.assign(values, options.specificCreateValues?.(options.provider.code, values) ?? {});
  return values;
}

/** `_get_specific_create_values` base (payment_transaction.py:286-299): none. */
export function defaultSpecificCreateValues(): Record<string, unknown> {
  return {};
}
