// Payment method availability decisions.
// Source: Odoo 20 addons/payment/models/payment_provider.py:804-881
// (`_find_available_payment_methods`).
//
// Odoo searches recordsets with a domain; the port takes the candidate
// records and applies the same filters. Partner country and currency are
// caller-resolved ids.

import { addToReport, type AvailabilityReport } from './report';
import { REPORT_REASONS_MAPPING } from './tables/report-reasons';

export interface PaymentMethodAvailabilityRecord {
  readonly id: number;
  readonly code: string;
  readonly active: boolean;
  readonly primaryPaymentMethodId: number | null;
  readonly supportTokenization: boolean;
  readonly supportExpressCheckout: boolean;
  readonly supportedCountryIds: readonly number[];
  readonly supportedCurrencyIds: readonly number[];
}

export interface FindAvailablePaymentMethodsOptions {
  readonly paymentMethods: readonly PaymentMethodAvailabilityRecord[];
  readonly partnerCountryId: number | null;
  readonly currencyId: number | null;
  readonly forceTokenization: boolean;
  readonly isExpressCheckout: boolean;
  readonly report?: AvailabilityReport<PaymentMethodAvailabilityRecord>;
}

/**
 * Find the payment methods available for a payment context.
 *
 * Odoo `_find_available_payment_methods` (payment_provider.py:804-881):
 * start from active primary methods (brands and the `unknown` method are
 * excluded by `primary_payment_method_ids`), then filter by partner country,
 * supported currencies, tokenization support when forced, and express
 * checkout support, logging every filtered-out group in the report.
 */
export function findAvailablePaymentMethods(
  options: FindAvailablePaymentMethodsOptions,
): PaymentMethodAvailabilityRecord[] {
  let paymentMethods = options.paymentMethods.filter(
    (paymentMethod) =>
      paymentMethod.active &&
      paymentMethod.primaryPaymentMethodId === null &&
      paymentMethod.code !== 'unknown',
  );
  addToReport(options.report, 'paymentMethods', paymentMethods);

  if (options.partnerCountryId !== null) {
    const unfiltered = paymentMethods;
    paymentMethods = paymentMethods.filter(
      (paymentMethod) =>
        paymentMethod.supportedCountryIds.length === 0 ||
        paymentMethod.supportedCountryIds.includes(options.partnerCountryId as number),
    );
    addToReport(
      options.report,
      'paymentMethods',
      unfiltered.filter((paymentMethod) => !paymentMethods.includes(paymentMethod)),
      false,
      REPORT_REASONS_MAPPING.incompatible_country,
    );
  }

  if (options.currencyId !== null) {
    const currencyId = options.currencyId;
    const unfiltered = paymentMethods;
    paymentMethods = paymentMethods.filter(
      (paymentMethod) =>
        paymentMethod.supportedCurrencyIds.length === 0 ||
        paymentMethod.supportedCurrencyIds.includes(currencyId),
    );
    addToReport(
      options.report,
      'paymentMethods',
      unfiltered.filter((paymentMethod) => !paymentMethods.includes(paymentMethod)),
      false,
      REPORT_REASONS_MAPPING.incompatible_currency,
    );
  }

  if (options.forceTokenization) {
    const unfiltered = paymentMethods;
    paymentMethods = paymentMethods.filter((paymentMethod) => paymentMethod.supportTokenization);
    addToReport(
      options.report,
      'paymentMethods',
      unfiltered.filter((paymentMethod) => !paymentMethods.includes(paymentMethod)),
      false,
      REPORT_REASONS_MAPPING.tokenization_not_supported,
    );
  }

  if (options.isExpressCheckout) {
    const unfiltered = paymentMethods;
    paymentMethods = paymentMethods.filter((paymentMethod) => paymentMethod.supportExpressCheckout);
    addToReport(
      options.report,
      'paymentMethods',
      unfiltered.filter((paymentMethod) => !paymentMethods.includes(paymentMethod)),
      false,
      REPORT_REASONS_MAPPING.express_checkout_not_supported,
    );
  }

  return paymentMethods;
}
