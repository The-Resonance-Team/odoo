// Pure ports of the hr.expense payment values of a company-paid expense.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned 67611077d3ee)
//   _prepare_payments_vals       :1920-2005
//   _prepare_linked_bill_payment_vals :2007-2056
// The ORM reads (_get_base_account, _get_expense_account_destination and the
// tax names) are inputs, the attachments are out of scope and creating the
// moves stays in the caller. The tax lines come from addon-account's
// computeMoveLineTaxLines (pkg-tax), never reimplemented here.

import { computeMoveLineTaxLines } from '@odoo/addon-account';
import { roundCurrency } from '@odoo/pkg-currency';

import type { MoveLineTaxLine } from '@odoo/addon-account';
import type { CompanyInput, CurrencyInput, GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

import { prepareMoveVals } from './accounting-move';
import type { MoveLineVals, MoveVals } from './accounting-move';
import { prepareExpenseBaseLine } from './taxes';

/** A generated tax journal item; the ORM spreads the grouping key into the line. */
export type TaxMoveLineVals = MoveLineTaxLine;

export interface PaymentVals {
  readonly date: string | null;
  readonly memo: string;
  /** Absent for the employee-paid bill payment, which has no journal. */
  readonly journalId?: bigint | null;
  readonly amount: number;
  readonly paymentType: 'outbound';
  readonly partnerType: 'supplier';
  readonly partnerId: bigint | null;
  readonly currencyId: bigint | null;
  readonly paymentMethodLineId: bigint | null;
  readonly companyId: bigint | null;
}

export interface PaymentMoveVals extends MoveVals {
  readonly date: string;
  readonly ref: string;
  readonly moveType?: 'entry';
  readonly journalId?: bigint | null;
  readonly partnerId?: bigint | null;
  readonly commercialPartnerId?: bigint | null;
  readonly currencyId: bigint | null;
  readonly companyId: bigint | null;
  readonly lineIds: readonly (MoveLineVals | TaxMoveLineVals)[];
  readonly partnerBankId?: bigint | null;
}

export interface PaymentsVals {
  readonly moveVals: PaymentMoveVals;
  readonly paymentVals: PaymentVals;
}

/** The record fields shared by every payment-values variant. */
export interface PaymentCommonValues {
  readonly expenseId: bigint;
  readonly expenseName: string;
  readonly employeeName: string;
  readonly moveLineName: string;
  readonly date: string | null;
  /** `fields.Date.context_today(self)`. */
  readonly today: string;
  readonly totalAmount: number;
  readonly totalAmountCurrency: number;
  /** `expense.currency_id.id`, written into the move and payment values. */
  readonly currencyId: bigint | null;
  readonly currencyRounding: number;
  readonly companyId: bigint | null;
  readonly vendorId: bigint | null;
  readonly journalId: bigint | null;
  /** `journal.name`, used only in the missing-payment-method message. */
  readonly journalName: string;
  readonly paymentMethodLineId: bigint | null;
  /** `_get_expense_account_destination()`, resolved by the caller. */
  readonly expenseAccountDestinationId: bigint | null;
  readonly paymentMode: string | null;
}

export interface PlainPaymentsValues extends PaymentCommonValues {
  /** `expense.currency_id` as pkg-tax sees it. */
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** `account.tax.name` by tax id, for the generated tax line names. */
  readonly taxNames?: ReadonlyMap<number, string>;
  /** `_get_base_account().id`, also the base line account. */
  readonly baseAccountId: bigint | null;
  readonly productId: bigint | null;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  /** The pkg-tax base line id; Odoo uses the expense id. */
  readonly baseLineId?: number;
}

export interface LinkedBillPaymentValues extends PaymentCommonValues {
  /** `expense.account_id`: the payable account neutralized by the payment. */
  readonly accountId: bigint | null;
}

export type PaymentsValsInput =
  | ({ readonly hasExistingBill: false } & PlainPaymentsValues)
  | ({ readonly hasExistingBill: true } & LinkedBillPaymentValues);

export interface PaymentValsFields {
  readonly date: string | null;
  readonly expenseName: string;
  readonly totalAmountCurrency: number;
  readonly currencyId: bigint | null;
  readonly paymentMethodLineId: bigint | null;
  readonly companyId: bigint | null;
}

/** The payment dict shared by the three variants (package-internal). */
export function paymentVals(
  values: PaymentValsFields,
  partnerId: bigint | null,
  journalId: bigint | null | undefined,
): PaymentVals {
  const vals: PaymentVals = {
    date: values.date,
    memo: values.expenseName,
    amount: values.totalAmountCurrency,
    paymentType: 'outbound',
    partnerType: 'supplier',
    partnerId,
    currencyId: values.currencyId,
    paymentMethodLineId: values.paymentMethodLineId,
    companyId: values.companyId,
  };
  return journalId === undefined ? vals : { ...vals, journalId };
}

// pkg-tax ids are opaque numbers or strings; the app ids are bigints.
function opaqueId(id: bigint | null): number | null {
  return id === null ? null : Number(id);
}

function plainPaymentsVals(values: PlainPaymentsValues): PaymentsVals {
  const rate = values.totalAmount ? Math.abs(values.totalAmountCurrency / values.totalAmount) : 0.0;
  const baseLine = {
    ...prepareExpenseBaseLine({
      id: values.baseLineId ?? 0,
      priceUnit: values.totalAmountCurrency,
      quantity: 1.0,
      taxes: values.taxes,
      currency: values.currency,
      company: values.company,
      rate,
      partnerId: opaqueId(values.vendorId),
    }),
    accountId: opaqueId(values.baseAccountId),
    analyticDistribution: values.analyticDistribution,
  };
  const taxResults = computeMoveLineTaxLines([baseLine], values.company, {
    includeCabaTags: values.paymentMode === 'company_account',
    taxNames: values.taxNames,
  });
  const baseUpdate = taxResults.baseLines[0];
  if (!baseUpdate) throw new Error('addon-account returned no base line');

  const totalTaxLineBalance = taxResults.taxLines.reduce((total, line) => total + line.balance, 0);
  const baseMoveLine: MoveLineVals = {
    name: values.moveLineName,
    accountId: values.baseAccountId,
    productId: values.productId,
    analyticDistribution: values.analyticDistribution,
    expenseId: values.expenseId,
    taxIds: values.taxes.map((tax) => tax.id),
    taxTagIds: baseUpdate.taxTagIds,
    amountCurrency: baseUpdate.amountCurrency,
    balance: values.totalAmount - totalTaxLineBalance,
    currencyId: values.currencyId,
    partnerId: values.vendorId,
  };
  const outstandingLine: MoveLineVals = {
    name: values.moveLineName,
    accountId: values.expenseAccountDestinationId,
    balance: -values.totalAmount,
    amountCurrency: roundCurrency(-values.totalAmountCurrency, values.currencyRounding),
    currencyId: values.currencyId,
    partnerId: values.vendorId,
  };
  return {
    moveVals: {
      ...prepareMoveVals([values.expenseId]),
      date: values.date ?? values.today,
      ref: values.expenseName,
      journalId: values.journalId,
      partnerId: values.vendorId,
      currencyId: values.currencyId,
      companyId: values.companyId,
      lineIds: [baseMoveLine, ...taxResults.taxLines, outstandingLine],
    },
    paymentVals: paymentVals(values, values.vendorId, values.journalId),
  };
}

/**
 * _prepare_linked_bill_payment_vals (:2007-2056): the payment of a company-paid
 * expense whose vendor bill exists. Two lines neutralize the bill payable and
 * credit the outstanding payments account; no tax is computed.
 */
export function prepareLinkedBillPaymentVals(values: LinkedBillPaymentValues): PaymentsVals {
  const moveLines: MoveLineVals[] = [
    {
      name: values.moveLineName,
      accountId: values.accountId,
      expenseId: values.expenseId,
      amountCurrency: values.totalAmountCurrency,
      balance: values.totalAmount,
      currencyId: values.currencyId,
      partnerId: values.vendorId,
    },
    {
      name: values.moveLineName,
      accountId: values.expenseAccountDestinationId,
      amountCurrency: -values.totalAmountCurrency,
      balance: -values.totalAmount,
      currencyId: values.currencyId,
      partnerId: values.vendorId,
    },
  ];
  return {
    moveVals: {
      ...prepareMoveVals([values.expenseId]),
      date: values.date ?? values.today,
      ref: values.expenseName,
      journalId: values.journalId,
      partnerId: values.vendorId,
      currencyId: values.currencyId,
      companyId: values.companyId,
      lineIds: moveLines,
    },
    paymentVals: paymentVals(values, values.vendorId, values.journalId),
  };
}

/**
 * _prepare_payments_vals (:1920-2005): the payment move and payment of a
 * company-paid expense. Without a payment method line Odoo raises UserError
 * (an Error here); an existing bill delegates to
 * _prepare_linked_bill_payment_vals.
 */
export function preparePaymentsVals(values: PaymentsValsInput): PaymentsVals {
  if (values.paymentMethodLineId === null) {
    throw new Error(
      `You need to add a manual payment method on the journal (${values.journalName})`,
    );
  }
  if (values.hasExistingBill) return prepareLinkedBillPaymentVals(values);
  return plainPaymentsVals(values);
}
