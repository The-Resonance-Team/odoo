import { describe, expect, test } from 'bun:test';

import {
  checkSourceJournal,
  checkTransferAccounts,
  massTransferDefaultError,
  massTransferDefaultValues,
  massTransferDestinationDomain,
  selectInboundTransferMethodLine,
  selectOutboundTransferMethodLine,
  shouldReconcileTransferLine,
  sourceJournal,
  transferMessageBodies,
  transferPaymentPlan,
  type SourceCheck,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/wizard/l10n_latam_payment_mass_transfer.py.
// Odoo tests: tests/test_third_party_checks.py test_check_transfer_wizard_selection,
// test_check_transfer_between_branches_without_common_transfer_account and test_deposit.

function check(overrides: Partial<SourceCheck> = {}): SourceCheck {
  return {
    id: 1n,
    paymentMethodLineCode: 'new_third_party_checks',
    paymentState: 'paid',
    currencyId: 1n,
    currentJournalId: 5n,
    ...overrides,
  };
}

describe('_get_source_journal', () => {
  test('the selection cannot be empty', () => {
    expect(sourceJournal([])).toEqual({
      journalId: null,
      error: 'Please select the checks to transfer.',
    });
  });

  test('every record must be a third party check', () => {
    expect(
      sourceJournal([check(), check({ id: 2n, paymentMethodLineCode: 'own_checks' })]),
    ).toEqual({
      journalId: null,
      error:
        'You have selected records which are not third party checks. ' +
        'Please call this action from the Third Party Checks menu.',
    });
  });

  test('the checks must be linked to posted payments', () => {
    expect(sourceJournal([check({ paymentState: 'draft' })])).toEqual({
      journalId: null,
      error: 'All the selected checks must be linked to posted payments.',
    });
    expect(sourceJournal([check({ paymentState: 'canceled' })])).toEqual({
      journalId: null,
      error: 'All the selected checks must be linked to posted payments.',
    });
  });

  test('the checks must share one currency', () => {
    expect(sourceJournal([check(), check({ id: 2n, currencyId: 2n })])).toEqual({
      journalId: null,
      error: 'All the selected checks must use the same currency.',
    });
  });

  test('the checks must be on hand on the same journal', () => {
    const error = {
      journalId: null,
      error: 'All the selected checks must be on hand and on the same journal.',
    };
    expect(sourceJournal([check(), check({ id: 2n, currentJournalId: 6n })])).toEqual(error);
    expect(sourceJournal([check({ currentJournalId: null })])).toEqual(error);
  });

  test('a valid selection returns its journal', () => {
    expect(sourceJournal([check(), check({ id: 2n })])).toEqual({ journalId: 5n, error: null });
  });
});

describe('_check_source_journal', () => {
  test('the wizard journal must be the checks journal', () => {
    expect(checkSourceJournal(5n, [check()])).toBeNull();
    expect(checkSourceJournal(6n, [check()])).toBe(
      'The checks must be transferred from the journal they are currently on.',
    );
  });

  test('the source validation runs first', () => {
    expect(checkSourceJournal(6n, [])).toBe('Please select the checks to transfer.');
  });
});

describe('default_get', () => {
  test('the action only opens on checks', () => {
    expect(massTransferDefaultError(null)).toBeNull();
    expect(massTransferDefaultError('l10n_latam.check')).toBeNull();
    expect(massTransferDefaultError('account.payment')).toBe(
      'This action can only be used on third party checks. ' +
        'Please call it from the Third Party Checks menu.',
    );
  });

  test('prefills the requested fields only', () => {
    expect(
      massTransferDefaultValues({
        activeModel: 'l10n_latam.check',
        fields: ['from_journal_id', 'check_ids'],
        checks: [check({ id: 1n }), check({ id: 2n })],
      }),
    ).toEqual({ error: null, values: { fromJournalId: 5n, checkIds: [1n, 2n] } });
    expect(
      massTransferDefaultValues({
        activeModel: 'l10n_latam.check',
        fields: ['to_journal_id'],
        checks: [check()],
      }),
    ).toEqual({ error: null, values: {} });
  });

  test('an invalid selection reports the checks error', () => {
    expect(
      massTransferDefaultValues({ activeModel: 'l10n_latam.check', fields: [], checks: [] }),
    ).toEqual({ error: 'Please select the checks to transfer.', values: {} });
  });

  test('without an active model nothing is prefilled', () => {
    expect(
      massTransferDefaultValues({ activeModel: null, fields: ['check_ids'], checks: [] }),
    ).toEqual({ error: null, values: {} });
  });
});

describe('_create_payments decisions', () => {
  test('both companies must share their transfer account', () => {
    expect(
      checkTransferAccounts(
        { transferAccountId: 3n, displayName: 'Company A' },
        { transferAccountId: 3n, displayName: 'Company B' },
      ),
    ).toBeNull();
    expect(
      checkTransferAccounts(
        { transferAccountId: 3n, displayName: 'Company A' },
        { transferAccountId: 4n, displayName: 'Company B' },
      ),
    ).toBe(
      'The Inter-Banks Transfer Account of "Company A" and "Company B" must be the same to transfer checks between them.',
    );
  });

  test('the outbound method line is the first that can move a check', () => {
    expect(
      selectOutboundTransferMethodLine([
        { id: 1n, code: 'manual' },
        { id: 2n, code: 'return_third_party_checks' },
        { id: 3n, code: 'out_third_party_checks' },
      ]),
    ).toEqual({ id: 2n, code: 'return_third_party_checks' });
    expect(selectOutboundTransferMethodLine([])).toBeNull();
  });

  test('the inbound method line receives existing third party checks', () => {
    expect(
      selectInboundTransferMethodLine([
        { id: 1n, code: 'new_third_party_checks' },
        { id: 2n, code: 'in_third_party_checks' },
      ]),
    ).toEqual({ id: 2n, code: 'in_third_party_checks' });
    expect(selectInboundTransferMethodLine([])).toBeNull();
  });

  test('the payment plan mirrors Odoo create values', () => {
    const plan = transferPaymentPlan({
      paymentDate: '2026-01-01',
      communication: 'deposit',
      currencyId: 1n,
      checkAmounts: [10, 20],
      checkIds: [11n, 12n],
      fromJournalId: 5n,
      toJournalId: 6n,
      fromCompanyPartnerId: 7n,
      toCompanyPartnerId: 8n,
      outboundMethodLineId: 2n,
      inboundMethodLineId: 3n,
    });
    expect(plan.outbound).toEqual({
      date: '2026-01-01',
      amount: 30,
      partnerId: 7n,
      paymentType: 'outbound',
      memo: 'deposit',
      journalId: 5n,
      currencyId: 1n,
      paymentMethodLineId: 2n,
      moveCheckIds: [11n, 12n],
    });
    expect(plan.inbound).toEqual({
      date: '2026-01-01',
      amount: 30,
      partnerId: 8n,
      paymentType: 'inbound',
      memo: 'deposit',
      journalId: 6n,
      currencyId: 1n,
      paymentMethodLineId: null,
      moveCheckIds: [11n, 12n],
    });
    expect(plan.inboundMethodLineId).toBe(3n);
    expect(plan.inboundSkipsCheckRemoval).toBe(false);
  });

  test('without a destination method the inbound post skips check removal', () => {
    const plan = transferPaymentPlan({
      paymentDate: null,
      communication: null,
      currencyId: null,
      checkAmounts: [],
      checkIds: [],
      fromJournalId: 5n,
      toJournalId: 6n,
      fromCompanyPartnerId: null,
      toCompanyPartnerId: null,
      outboundMethodLineId: null,
      inboundMethodLineId: null,
    });
    expect(plan.inboundSkipsCheckRemoval).toBe(true);
    expect(plan.outbound.paymentMethodLineId).toBeNull();
  });

  test('the messages cross-link the two payments', () => {
    expect(transferMessageBodies('<a>from</a>', '<a>to</a>')).toEqual({
      inboundBody: 'This payment has been created from: <a>from</a>',
      outboundBody: 'A second payment has been created: <a>to</a>',
    });
  });

  test('reconciliation targets unreconciled lines of the destination account', () => {
    expect(
      shouldReconcileTransferLine({ accountId: 9n, reconciled: false, destinationAccountId: 9n }),
    ).toBe(true);
    expect(
      shouldReconcileTransferLine({ accountId: 9n, reconciled: true, destinationAccountId: 9n }),
    ).toBe(false);
    expect(
      shouldReconcileTransferLine({ accountId: 4n, reconciled: false, destinationAccountId: 9n }),
    ).toBe(false);
  });
});

describe('to_journal_id domain', () => {
  test('bank or cash journals other than the source, in its currency', () => {
    expect(massTransferDestinationDomain(5n, 1n)).toEqual([
      ['type', 'in', ['bank', 'cash']],
      ['id', '!=', 5n],
      ['currency_id', '=', 1n],
    ]);
  });
});
