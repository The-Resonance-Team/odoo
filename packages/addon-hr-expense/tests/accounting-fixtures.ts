// Shared values for the hr.expense accounting bridge tests.
import type { LinkedBillPaymentValues, PlainPaymentsValues } from '@odoo/addon-hr-expense';
import type { CompanyInput, CurrencyInput, RepartitionLineInput, TaxInput } from '@odoo/pkg-tax';

export const USD: CurrencyInput = { id: 1, rounding: 0.01, decimalPlaces: 2 };
export const EUR: CurrencyInput = { id: 2, rounding: 0.01, decimalPlaces: 2 };
export const company: CompanyInput = {
  currency: USD,
  taxCalculationRoundingMethod: 'round_per_line',
};

/** A percent tax with explicit repartition lines, like a stored account.tax. */
export function percentTax(id: number, amount: number, extra: Partial<TaxInput> = {}): TaxInput {
  const repartitionLines: RepartitionLineInput[] = [
    { id: id * 10, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
    { id: id * 10 + 1, factorPercent: 100, repartitionType: 'tax', documentType: 'invoice' },
  ];
  return {
    id,
    sequence: id,
    amount,
    amountType: 'percent',
    includeBaseAmount: false,
    repartitionLines,
    ...extra,
  };
}

export const TAX_15 = percentTax(1, 15);
export const TAX_15B = percentTax(2, 15);

/** The shared record fields of the payment values. */
export const common = {
  expenseId: 100n,
  expenseName: 'Company PC 1000 + 15%',
  employeeName: 'expense_employee',
  moveLineName: 'expense_employee: Company PC 1000 + 15%',
  date: '2021-10-12',
  today: '2026-12-11',
  totalAmount: 1000,
  totalAmountCurrency: 1000,
  currencyId: 1n,
  currencyRounding: 0.01,
  companyId: 1n,
  vendorId: 9n,
  journalId: 7n,
  journalName: 'Purchase Journal',
  paymentMethodLineId: 8n,
  expenseAccountDestinationId: 50n,
  paymentMode: 'company_account',
};

export function plainValues(overrides: Partial<PlainPaymentsValues> = {}): PlainPaymentsValues {
  return {
    ...common,
    currency: USD,
    company,
    taxes: [TAX_15],
    taxNames: new Map([
      [1, '15%'],
      [2, '15% (copy)'],
    ]),
    baseAccountId: 40n,
    productId: 11n,
    analyticDistribution: null,
    ...overrides,
  };
}

export function linkedValues(
  overrides: Partial<LinkedBillPaymentValues> = {},
): LinkedBillPaymentValues {
  return { ...common, accountId: 30n, ...overrides };
}
