import { describe, expect, test } from 'bun:test';

import {
  matchWireTransferTransactions,
  partnerMatches,
  statementLineMatchesTransaction,
} from '@odoo/addon-account-payment-custom';
import type {
  BankStatementLine,
  WireTransferTransaction,
} from '@odoo/addon-account-payment-custom';

// Source: odoo-old/addons/account_payment_custom/models/account_bank_statement_line.py
// (Odoo 20 @ 67611077d3ee). Odoo cases are cited where the ORM allows a pure
// equivalent.

const USD = 1n;
const EUR = 2n;
const COMPANY = 10n;

function transaction(overrides: Partial<WireTransferTransaction> = {}): WireTransferTransaction {
  return {
    id: 100n,
    companyId: COMPANY,
    reference: 'TX-0001',
    partnerId: 7n,
    commercialPartnerId: 7n,
    commercialPartnerName: 'Azure Interior',
    currencyId: USD,
    currencyRounding: 0.01,
    amount: 100,
    ...overrides,
  };
}

function line(overrides: Partial<BankStatementLine> = {}): BankStatementLine {
  return {
    id: 200n,
    companyId: COMPANY,
    paymentRef: 'TX-0001',
    partnerId: 7n,
    partnerName: 'Azure Interior',
    currencyId: USD,
    amount: 100,
    ...overrides,
  };
}

describe('_cron_confirm_wire_transfer_transactions (:23-61)', () => {
  test('a matching statement line confirms the transaction', () => {
    // Odoo test_matching_statement_line_confirms_wire_transfer_transaction
    // (tests/test_account_bank_statement_line.py:12-24): the line has the
    // transaction reference, partner and amount, so tx._record marks it done.
    expect(matchWireTransferTransactions([transaction()], [line()])).toEqual([
      { transactionId: 100n, statementLineIds: [200n] },
    ]);
  });

  test('a non-matching reference does not confirm', () => {
    // Odoo test_non_matching_statement_line_does_not_confirm_wire_transfer_transaction
    // (tests/test_account_bank_statement_line.py:26-37): payment_ref S00098.
    expect(
      matchWireTransferTransactions([transaction()], [line({ paymentRef: 'S00098' })]),
    ).toEqual([]);
  });

  test('only the matching lines are reported', () => {
    const matches = matchWireTransferTransactions(
      [transaction()],
      [line({ id: 201n, amount: 99 }), line({ id: 202n }), line({ id: 203n, currencyId: EUR })],
    );
    expect(matches).toEqual([{ transactionId: 100n, statementLineIds: [202n] }]);
  });

  test('one entry per matching transaction, in input order', () => {
    const matches = matchWireTransferTransactions(
      [transaction({ id: 101n, reference: 'TX-A' }), transaction({ id: 102n, reference: 'TX-B' })],
      [line({ id: 201n, paymentRef: 'TX-B' })],
    );
    expect(matches).toEqual([{ transactionId: 102n, statementLineIds: [201n] }]);
  });

  test('another company does not match, like the company search domain', () => {
    expect(matchWireTransferTransactions([transaction()], [line({ companyId: 11n })])).toEqual([]);
  });

  test('another currency does not match', () => {
    expect(matchWireTransferTransactions([transaction()], [line({ currencyId: EUR })])).toEqual([]);
  });

  test('the amount is compared at the transaction currency rounding', () => {
    expect(matchWireTransferTransactions([transaction()], [line({ amount: 100.02 })])).toEqual([]);
    // compare_amounts rounds each side: 100.004 and 100.001 are both 100.00.
    expect(
      matchWireTransferTransactions(
        [transaction({ amount: 100.001 })],
        [line({ amount: 100.004 })],
      ),
    ).toEqual([{ transactionId: 100n, statementLineIds: [200n] }]);
  });
});

describe('partnerMatches (:51-56)', () => {
  test('the line partner must be the commercial partner', () => {
    expect(partnerMatches({ partnerId: 7n, partnerName: null }, transaction())).toBe(true);
    expect(partnerMatches({ partnerId: 8n, partnerName: 'Azure Interior' }, transaction())).toBe(
      false,
    );
  });

  test('without a line partner the partner name is compared', () => {
    expect(partnerMatches({ partnerId: null, partnerName: 'Azure Interior' }, transaction())).toBe(
      true,
    );
    expect(partnerMatches({ partnerId: null, partnerName: 'Other' }, transaction())).toBe(false);
  });

  test('two empty partners are equal, as Odoo compares empty recordsets', () => {
    const emptyTransaction = transaction({
      partnerId: null,
      commercialPartnerId: null,
      commercialPartnerName: null,
    });
    expect(partnerMatches({ partnerId: null, partnerName: null }, emptyTransaction)).toBe(true);
  });
});

describe('statementLineMatchesTransaction', () => {
  test('all conditions must hold', () => {
    expect(statementLineMatchesTransaction(line(), transaction())).toBe(true);
    expect(statementLineMatchesTransaction(line({ paymentRef: 'OTHER' }), transaction())).toBe(
      false,
    );
  });
});
