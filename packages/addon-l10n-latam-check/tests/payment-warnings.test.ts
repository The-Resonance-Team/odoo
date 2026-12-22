import { describe, expect, test } from 'bun:test';

import {
  CHECK_AMOUNT_MISMATCH_MESSAGE,
  CHECK_CURRENCY_MISMATCH_MESSAGE,
  blockingWarningMessages,
  checkWarningMessage,
  duplicateCheckWarning,
  formatWarningMessage,
  reconciledChecksError,
  type BlockingWarningInput,
  type WarningCheckFacts,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_payment.py:92-218.
// Odoo tests: tests/test_third_party_checks.py expects these messages by regex
// ("it seems it has been moved by another payment", "Some checks are already in
// hand and can't be received again", "Some checks are not anymore in journal,");
// the exact strings below are the source strings.

function checkFacts(overrides: Partial<WarningCheckFacts> = {}): WarningCheckFacts {
  return {
    displayName: 'CHK1',
    currencyId: 1n,
    amount: 10,
    paymentState: 'paid',
    currentJournalId: 5n,
    lastOperationDate: null,
    lastOperationDisplayName: null,
    ...overrides,
  };
}

function warningInput(overrides: Partial<BlockingWarningInput> = {}): BlockingWarningInput {
  return {
    state: 'draft',
    paymentMethodCode: 'new_third_party_checks',
    paymentType: 'inbound',
    currencyId: 1n,
    amount: 10,
    currencyRounding: 0.01,
    journalId: 5n,
    date: '2023-11-06',
    now: '2023-11-06 08:00:00',
    isTransfer: false,
    checks: [checkFacts()],
    moveChecks: [],
    formatDate: (date) => date,
    ...overrides,
  };
}

describe('blockingWarningMessages', () => {
  test('only draft check payments are checked', () => {
    expect(blockingWarningMessages(warningInput({ state: 'paid' }))).toEqual([]);
    expect(blockingWarningMessages(warningInput({ paymentMethodCode: 'manual' }))).toEqual([]);
  });

  test('the payment and check currencies must match', () => {
    const messages = blockingWarningMessages(
      warningInput({ checks: [checkFacts({ currencyId: 2n })] }),
    );
    expect(messages).toEqual([CHECK_CURRENCY_MISMATCH_MESSAGE]);
    expect(CHECK_CURRENCY_MISMATCH_MESSAGE).toBe(
      'The currency of the payment and the currency of the check must be the same.',
    );
  });

  test('the checks total must equal the payment amount at the currency rounding', () => {
    expect(blockingWarningMessages(warningInput({ amount: 9 }))).toEqual([
      CHECK_AMOUNT_MISMATCH_MESSAGE,
    ]);
    expect(CHECK_AMOUNT_MISMATCH_MESSAGE).toBe(
      'The amount of the payment  does not match the amount of the selected check. Please try to deselect and select the check again.',
    );
    // 10 - 9.999 is zero at a 0.01 rounding.
    expect(blockingWarningMessages(warningInput({ amount: 9.999 }))).toEqual([]);
  });

  test('unposted moved checks render the mapped list with Python repr', () => {
    expect(
      blockingWarningMessages(
        warningInput({
          paymentMethodCode: 'out_third_party_checks',
          paymentType: 'outbound',
          moveChecks: [
            checkFacts({ displayName: 'CHK1', paymentState: 'draft' }),
            checkFacts({ displayName: 'CHK2', paymentState: 'draft' }),
          ],
        }),
      ),
    ).toEqual([`Selected checks "['CHK1', 'CHK2']" are not posted`]);
  });

  test('an outbound payment warns when a check is no longer in its journal', () => {
    expect(
      blockingWarningMessages(
        warningInput({
          paymentMethodCode: 'out_third_party_checks',
          paymentType: 'outbound',
          moveChecks: [checkFacts({ currentJournalId: 6n })],
        }),
      ),
    ).toEqual([
      'Some checks are not anymore in journal, it seems it has been moved by another payment.',
    ]);
  });

  test('an inbound payment warns when the checks are already in hand', () => {
    expect(
      blockingWarningMessages(
        warningInput({
          paymentMethodCode: 'in_third_party_checks',
          paymentType: 'inbound',
          moveChecks: [
            checkFacts({ displayName: 'CHK1', currentJournalId: 5n }),
            checkFacts({ displayName: 'CHK2', currentJournalId: 6n }),
          ],
        }),
      ),
    ).toEqual(["Some checks are already in hand and can't be received again. Checks: CHK1, CHK2"]);
  });

  test('a transfer does not warn about checks in hand', () => {
    expect(
      blockingWarningMessages(
        warningInput({
          paymentMethodCode: 'in_third_party_checks',
          paymentType: 'inbound',
          isTransfer: true,
          moveChecks: [checkFacts({ currentJournalId: 5n })],
        }),
      ),
    ).toEqual([]);
  });

  test('a check moved with a date before its last operation warns', () => {
    expect(
      blockingWarningMessages(
        warningInput({
          paymentMethodCode: 'out_third_party_checks',
          paymentType: 'outbound',
          date: '2023-11-06',
          moveChecks: [
            checkFacts({
              lastOperationDate: '2023-11-07',
              lastOperationDisplayName: 'transfer in',
            }),
          ],
          formatDate: (date) => 'formatted ' + date,
        }),
      ),
    ).toEqual([
      "It seems you're trying to move a check with a date (formatted 2023-11-06) prior to last operation done with the check (transfer in). This may be wrong, please double check it. By continue, the last operation on the check will remain being transfer in",
    ]);
  });
});

describe('warning message formatting', () => {
  test('messages become a bullet list, or null', () => {
    expect(formatWarningMessage([])).toBeNull();
    expect(formatWarningMessage(['first', 'second'])).toBe('* first\n* second');
  });

  test('the duplicate warning joins the found display names', () => {
    expect(duplicateCheckWarning([])).toBeNull();
    expect(duplicateCheckWarning(['CHK1', 'CHK2'])).toBe(
      'Other checks were found with same number, issuer and bank. Please double check you are not ' +
        'encoding the same check more than once. List of other payments/checks: CHK1, CHK2',
    );
  });

  test('non-check methods have no warning message', () => {
    expect(
      checkWarningMessage({
        paymentMethodCode: 'manual',
        blockingMessages: ['ignored'],
        duplicateCheckDisplayNames: ['ignored'],
      }),
    ).toBeNull();
  });

  test('new third-party checks append the duplicate warning', () => {
    expect(
      checkWarningMessage({
        paymentMethodCode: 'new_third_party_checks',
        blockingMessages: ['blocked'],
        duplicateCheckDisplayNames: ['CHK1'],
      }),
    ).toBe(
      '* blocked\n* Other checks were found with same number, issuer and bank. Please double check you are not ' +
        'encoding the same check more than once. List of other payments/checks: CHK1',
    );
  });

  test('own checks only keep the blocking messages', () => {
    expect(
      checkWarningMessage({
        paymentMethodCode: 'own_checks',
        blockingMessages: ['blocked'],
        duplicateCheckDisplayNames: ['CHK1'],
      }),
    ).toBe('* blocked');
  });

  test('reconciled checks block cancel and reopen with their states', () => {
    expect(reconciledChecksError([])).toBeNull();
    expect(reconciledChecksError([{ name: '0001', issueState: 'handed' }])).toBeNull();
    expect(
      reconciledChecksError([
        { name: '0001', issueState: 'debited' },
        { name: null, issueState: 'voided' },
      ]),
    ).toBe(
      "You can't cancel or re-open a payment with checks if some check has been debited or been voided. " +
        'Checks:\n* 0001 (debited)\n* False (voided)',
    );
  });
});
