// The hr.expense base line and its tax details.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned 67611077d3ee)
//   _prepare_base_line_for_taxes_computation :2219-2224
// on top of account.tax._prepare_base_line_for_taxes_computation
// (odoo-old/addons/account/models/account_tax.py:1596-1685). The tax math is
// pkg-tax's, never reimplemented here.

import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type {
  BaseLineInput,
  BaseLineWithDetails,
  CompanyInput,
  CurrencyInput,
  GroupTaxInput,
  OpaqueId,
  SpecialMode,
  TaxInput,
} from '@odoo/pkg-tax';

export interface ExpenseTaxValues {
  /** `expense.id`; pkg-tax base line ids are numbers. */
  readonly id?: number;
  readonly priceUnit: number;
  readonly quantity: number;
  /** `expense.tax_ids`. */
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** `expense.currency_id`. */
  readonly currency: CurrencyInput;
  /** The company currency and its tax rounding method. */
  readonly company: CompanyInput;
  /** `expense.currency_rate`; Odoo's default is 1.0. */
  readonly rate?: number;
  /** `expense.vendor_id`, opaque to pkg-tax. */
  readonly partnerId?: OpaqueId | null;
  /** Defaults to 'total_included', like the hr_expense override. */
  readonly specialMode?: SpecialMode;
}

/**
 * _prepare_base_line_for_taxes_computation (:2219-2224): the expense is the
 * record, so its price/quantity/taxes/currency are passed in; the special
 * mode is forced to total_included (all expense taxes behave price included)
 * and the rate is the expense currency rate.
 */
export function prepareExpenseBaseLine(values: ExpenseTaxValues): BaseLineInput {
  return {
    id: values.id ?? 0,
    priceUnit: values.priceUnit,
    quantity: values.quantity,
    discount: 0.0,
    taxes: values.taxes,
    currency: values.currency,
    rate: values.rate ?? 1.0,
    isRefund: false,
    specialMode: values.specialMode ?? 'total_included',
    documentTaxMode: false,
    partnerId: values.partnerId ?? null,
  };
}

/**
 * _prepare_base_line_for_taxes_computation then
 * account.tax._add_tax_details_in_base_line and
 * _round_base_lines_tax_details (account_tax.py:1748-1822, 2229-2339),
 * through pkg-tax's computeBaseLinesTaxDetails.
 */
export function computeExpenseTaxDetails(values: ExpenseTaxValues): BaseLineWithDetails {
  const [line] = computeBaseLinesTaxDetails([prepareExpenseBaseLine(values)], values.company);
  if (!line) throw new Error('pkg-tax returned no base line');
  return line;
}
