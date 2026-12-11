import { describe, expect, test } from 'bun:test';

import {
  prepareLinkedBillPaidByEmployeePaymentVals,
  prepareLinkedBillPaymentVals,
  preparePaymentsVals,
} from '@odoo/addon-hr-expense';

import type { LinkedBillPaidByEmployeeValues } from '@odoo/addon-hr-expense';

import { linkedValues } from './accounting-fixtures';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): _prepare_linked_bill_payment_vals :2007-2056 and
// _prepare_linked_bill_paid_by_employee_payment_vals :2092-2193.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:1168-1272 (bill sent
// separately) and :1287-1403 (employee-paid linked bill).

describe('prepareLinkedBillPaymentVals (:2007-2056)', () => {
  test('the payable is neutralized and the outstanding payments credited', () => {
    // test_expenses.py:1168-1272: the entry accounts are the vendor payable and
    // the outstanding payments account, with the vendor as partner.
    const { moveVals, paymentVals } = prepareLinkedBillPaymentVals(linkedValues());
    expect(moveVals).toMatchObject({
      name: '/',
      expenseIds: [100n],
      date: '2021-10-12',
      ref: 'Company PC 1000 + 15%',
      journalId: 7n,
      partnerId: 9n,
      currencyId: 1n,
      companyId: 1n,
    });
    expect(moveVals.lineIds).toEqual([
      {
        name: 'expense_employee: Company PC 1000 + 15%',
        accountId: 30n,
        expenseId: 100n,
        amountCurrency: 1000,
        balance: 1000,
        currencyId: 1n,
        partnerId: 9n,
      },
      {
        name: 'expense_employee: Company PC 1000 + 15%',
        accountId: 50n,
        amountCurrency: -1000,
        balance: -1000,
        currencyId: 1n,
        partnerId: 9n,
      },
    ]);
    expect(paymentVals).toMatchObject({
      journalId: 7n,
      paymentMethodLineId: 8n,
      partnerId: 9n,
      amount: 1000,
    });
  });

  test('without a vendor the partner is empty', () => {
    // test_expenses.py:1222-1271: the payment entry and its lines have no partner.
    const { moveVals, paymentVals } = prepareLinkedBillPaymentVals(
      linkedValues({ vendorId: null }),
    );
    expect(paymentVals.partnerId).toBeNull();
    expect(moveVals.partnerId).toBeNull();
    expect(
      moveVals.lineIds.map((line) => (line as { partnerId: bigint | null }).partnerId),
    ).toEqual([null, null]);
  });

  test('_prepare_payments_vals delegates to it for an existing bill', () => {
    const { moveVals } = preparePaymentsVals({ hasExistingBill: true, ...linkedValues() });
    expect(moveVals.lineIds).toHaveLength(2);
    expect(moveVals.lineIds[0]).toMatchObject({ accountId: 30n, balance: 1000 });
    expect(moveVals.lineIds[1]).toMatchObject({ accountId: 50n, balance: -1000 });
  });
});

describe('prepareLinkedBillPaidByEmployeePaymentVals (:2092-2193)', () => {
  const values: LinkedBillPaidByEmployeeValues = {
    expenseId: 100n,
    expenseName: 'Expense matched to bill',
    moveLineName: 'expense_employee: Expense matched to bill',
    date: '2021-10-12',
    today: '2026-12-11',
    totalAmount: 100,
    totalAmountCurrency: 100,
    currencyId: 1n,
    companyId: 1n,
    vendorId: 9n,
    employeePartnerId: 21n,
    accountId: 30n,
    outstandingAccountId: 55n,
    paymentMethodLineId: 8n,
    bankJournalId: 6n,
    employeePrimaryBankAccountId: 23n,
  };

  test('the debt transfer entry moves the payable from the vendor to the employee', () => {
    // test_expenses.py:1287-1403: debit 100 vendor / credit 100 employee on the
    // payable account.
    const { debtTransferMoveVals } = prepareLinkedBillPaidByEmployeePaymentVals(values);
    expect(debtTransferMoveVals).toEqual({
      date: '2021-10-12',
      ref: 'Expense matched to bill',
      moveType: 'entry',
      currencyId: 1n,
      companyId: 1n,
      lineIds: [
        {
          name: 'expense_employee: Expense matched to bill',
          accountId: 30n,
          expenseId: 100n,
          amountCurrency: 100,
          balance: 100,
          currencyId: 1n,
          partnerId: 9n,
        },
        {
          name: 'expense_employee: Expense matched to bill',
          accountId: 30n,
          expenseId: 100n,
          amountCurrency: -100,
          balance: -100,
          currencyId: 1n,
          partnerId: 21n,
        },
      ],
    });
  });

  test('the payment move pays the employee from outstanding payments', () => {
    const { paymentMoveVals } = prepareLinkedBillPaidByEmployeePaymentVals(values);
    expect(paymentMoveVals).toMatchObject({
      name: '/',
      expenseIds: [100n],
      moveType: 'entry',
      partnerId: 21n,
      journalId: 6n,
      commercialPartnerId: 21n,
      partnerBankId: 23n,
      currencyId: 1n,
      companyId: 1n,
    });
    expect(paymentMoveVals.lineIds).toEqual([
      {
        name: 'expense_employee: Expense matched to bill',
        accountId: 30n,
        expenseId: 100n,
        amountCurrency: 100,
        balance: 100,
        currencyId: 1n,
        partnerId: 21n,
      },
      {
        name: 'expense_employee: Expense matched to bill',
        accountId: 55n,
        amountCurrency: -100,
        balance: -100,
        currencyId: 1n,
        partnerId: 21n,
      },
    ]);
  });

  test('the payment has no journal and pays the employee partner', () => {
    const { paymentVals } = prepareLinkedBillPaidByEmployeePaymentVals(values);
    expect(paymentVals).toEqual({
      date: '2021-10-12',
      memo: 'Expense matched to bill',
      amount: 100,
      paymentType: 'outbound',
      partnerType: 'supplier',
      partnerId: 21n,
      currencyId: 1n,
      paymentMethodLineId: 8n,
      companyId: 1n,
    });
  });
});
