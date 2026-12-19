// Provider, payment method and token availability decisions.
// Source: Odoo 20 addons/payment/models/payment_provider.py:671-940
// (`_find_available_providers`, `_is_tokenization_required`,
// `_find_available_payment_methods`, `_find_available_tokens`,
// `_get_validation_amount`, `_get_validation_currency`).
//
// Odoo searches recordsets with a domain; the port takes the candidate
// records and applies the same filters. Company ancestry and currency
// conversion are database lookups and stay with the caller.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

import { addToReport, type AvailabilityReport } from './report';
import { REPORT_REASONS_MAPPING } from './tables/report-reasons';

/** The `payment.provider` fields the availability filter reads. */
export interface ProviderAvailabilityRecord {
  readonly id: number;
  readonly isPublished: boolean;
  readonly allowTokenization: boolean;
  readonly allowExpressCheckout: boolean;
  readonly availableCountryIds: readonly number[];
  readonly availableCurrencyIds: readonly number[];
  readonly minimumAmount: number;
  readonly maximumAmount: number;
  /** Null when the provider has no module (always considered installed). */
  readonly moduleState: string | null;
  /** Null for a company-shared provider. */
  readonly companyId: number | null;
}

export interface FindAvailableProvidersOptions {
  readonly providers: readonly ProviderAvailabilityRecord[];
  /** The company of the payment flow. */
  readonly companyId: number;
  /** The company and its ancestors, from `parent_path`. */
  readonly companyAncestorIds: readonly number[];
  readonly isInternalUser: boolean;
  readonly partnerCountryId: number | null;
  /** The payment currency id, or null when it does not exist. */
  readonly currencyId: number | null;
  /** The amount to pay, in the payment currency. */
  readonly amount: number;
  /** The amount converted to the company currency (only read when a currency is set). */
  readonly convertedAmount: number;
  /** The payment currency rounding, for `compare_amounts`. */
  readonly currencyRounding: number;
  readonly isValidation: boolean;
  readonly forceTokenization: boolean;
  /** The result of the provider's `_is_tokenization_required` override. */
  readonly isTokenizationRequired: boolean;
  readonly isExpressCheckout: boolean;
  readonly report?: AvailabilityReport<ProviderAvailabilityRecord>;
}

/**
 * Find the providers available for a payment context.
 *
 * Odoo `_find_available_providers` (payment_provider.py:671-789) applies,
 * in order: installed module (or no module) and company compatibility;
 * publication for non-internal users; partner country; currency; minimum and
 * maximum amounts (against the converted amount, compared with the payment
 * currency rounding); tokenization support when forced or required; express
 * checkout support. Each filtered-out group is logged in the report.
 */
export function findAvailableProviders(
  options: FindAvailableProvidersOptions,
): ProviderAvailabilityRecord[] {
  const ancestors = new Set(options.companyAncestorIds);
  let providers = options.providers.filter(
    (provider) =>
      (provider.moduleState === 'installed' || provider.moduleState === null) &&
      (provider.companyId === null || ancestors.has(provider.companyId)),
  );
  addToReport(options.report, 'providers', providers);

  if (!options.isInternalUser) {
    providers = providers.filter((provider) => provider.isPublished);
  }

  if (options.partnerCountryId !== null) {
    const partnerCountryId = options.partnerCountryId;
    const unfiltered = providers;
    providers = providers.filter(
      (provider) =>
        provider.availableCountryIds.length === 0 ||
        provider.availableCountryIds.includes(partnerCountryId),
    );
    addToReport(
      options.report,
      'providers',
      unfiltered.filter((provider) => !providers.includes(provider)),
      false,
      REPORT_REASONS_MAPPING.incompatible_country,
    );
  }

  if (options.currencyId !== null) {
    const currencyId = options.currencyId;
    const unfiltered = providers;
    providers = providers.filter(
      (provider) =>
        provider.availableCurrencyIds.length === 0 ||
        provider.availableCurrencyIds.includes(currencyId),
    );
    addToReport(
      options.report,
      'providers',
      unfiltered.filter((provider) => !providers.includes(provider)),
      false,
      REPORT_REASONS_MAPPING.incompatible_currency,
    );
  }

  if (!options.isValidation && options.currencyId !== null) {
    const unfiltered = providers;
    providers = providers.filter(
      (provider) =>
        (!provider.minimumAmount ||
          compareCurrencyAmounts(
            provider.minimumAmount,
            options.convertedAmount,
            options.currencyRounding,
          ) !== 1) &&
        (!provider.maximumAmount ||
          compareCurrencyAmounts(
            provider.maximumAmount,
            options.convertedAmount,
            options.currencyRounding,
          ) !== -1),
    );
    addToReport(
      options.report,
      'providers',
      unfiltered.filter((provider) => !providers.includes(provider)),
      false,
      REPORT_REASONS_MAPPING.exceed_min_or_max_amount,
    );
  }

  if (options.forceTokenization || options.isTokenizationRequired) {
    const unfiltered = providers;
    providers = providers.filter((provider) => provider.allowTokenization);
    addToReport(
      options.report,
      'providers',
      unfiltered.filter((provider) => !providers.includes(provider)),
      false,
      REPORT_REASONS_MAPPING.tokenization_not_supported,
    );
  }

  if (options.isExpressCheckout) {
    const unfiltered = providers;
    providers = providers.filter((provider) => provider.allowExpressCheckout);
    addToReport(
      options.report,
      'providers',
      unfiltered.filter((provider) => !providers.includes(provider)),
      false,
      REPORT_REASONS_MAPPING.express_checkout_not_supported,
    );
  }

  return providers;
}

/** `_is_tokenization_required` base (payment_provider.py:792-801). */
export function isTokenizationRequired(): boolean {
  return false;
}
