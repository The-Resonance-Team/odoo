// Pure port of the employee-paid bill payment values.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned 67611077d3ee)
//   _prepare_linked_bill_paid_by_employee_payment_vals :2092-2193
// The bank journal search and _get_outstanding_account_id are inputs, the
// attachment copies are out of scope and creating the moves stays in the
// caller.

import { prepareMoveVals } from './accounting-move';
import { paymentVals } from './accounting-payment';

import type { MoveLineVals } from './accounting-move';
import type { PaymentMoveVals, PaymentVals } from './accounting-payment';

export interface LinkedBillPaidByEmployeeValues {
  readonly expenseId: bigint;
  readonly expenseName: string;
  readonly moveLineName: string;
  readonly date: string | null;
  readonly today: string;
  readonly totalAmount: number;
  readonly totalAmountCurrency: number;
  readonly currencyId: bigint | null;
  readonly companyId: bigint | null;
  readonly vendorId: bigint | null;
  /** `employee_id.user_id.partner_id.id`. */
  readonly employeePartnerId: bigint | null;
  /** `expense.account_id`. */
  readonly accountId: bigint | null;
  /** `_get_outstanding_account_id()`. */
  readonly outstandingAccountId: bigint | null;
  readonly paymentMethodLineId: bigint | null;
  /** The first bank journal of the company, searched by the caller. */
  readonly bankJournalId: bigint | null;
  readonly employeePrimaryBankAccountId: bigint | null;
}

/** The miscellaneous entry moving the payable from the vendor to the employee. */
export interface DebtTransferMoveVals {
  readonly date: string;
  readonly ref: string;
  readonly moveType: 'entry';
  readonly currencyId: bigint | null;
  readonly companyId: bigint | null;
  readonly lineIds: readonly MoveLineVals[];
}

export interface LinkedBillPaidByEmployeeVals {
  readonly paymentMoveVals: PaymentMoveVals;
  readonly paymentVals: PaymentVals;
  readonly debtTransferMoveVals: DebtTransferMoveVals;
}

/**
 * _prepare_linked_bill_paid_by_employee_payment_vals (:2092-2193): for an
 * employee-paid expense with an existing bill, the debt transfer entry (vendor
 * payable -> employee payable on a miscellaneous entry), the payment of the
 * employee and the payment move (employee payable -> outstanding payments on
 * the bank journal).
 */
export function prepareLinkedBillPaidByEmployeePaymentVals(
  values: LinkedBillPaidByEmployeeValues,
): LinkedBillPaidByEmployeeVals {
  const date = values.date ?? values.today;
  const debtTransferLines: MoveLineVals[] = [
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
      accountId: values.accountId,
      expenseId: values.expenseId,
      amountCurrency: -values.totalAmountCurrency,
      balance: -values.totalAmount,
      currencyId: values.currencyId,
      partnerId: values.employeePartnerId,
    },
  ];
  const paymentMoveLines: MoveLineVals[] = [
    {
      name: values.moveLineName,
      accountId: values.accountId,
      expenseId: values.expenseId,
      amountCurrency: values.totalAmountCurrency,
      balance: values.totalAmount,
      currencyId: values.currencyId,
      partnerId: values.employeePartnerId,
    },
    {
      name: values.moveLineName,
      accountId: values.outstandingAccountId,
      amountCurrency: -values.totalAmountCurrency,
      balance: -values.totalAmount,
      currencyId: values.currencyId,
      partnerId: values.employeePartnerId,
    },
  ];
  return {
    paymentMoveVals: {
      ...prepareMoveVals([values.expenseId]),
      date,
      ref: values.expenseName,
      moveType: 'entry',
      partnerId: values.employeePartnerId,
      journalId: values.bankJournalId,
      commercialPartnerId: values.employeePartnerId,
      currencyId: values.currencyId,
      companyId: values.companyId,
      lineIds: paymentMoveLines,
      partnerBankId: values.employeePrimaryBankAccountId,
    },
    paymentVals: paymentVals(values, values.employeePartnerId, undefined),
    debtTransferMoveVals: {
      date,
      ref: values.expenseName,
      moveType: 'entry',
      currencyId: values.currencyId,
      companyId: values.companyId,
      lineIds: debtTransferLines,
    },
  };
}
