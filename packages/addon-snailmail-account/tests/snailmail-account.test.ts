import { describe, expect, test } from 'bun:test';

import {
  SNAILMAIL_SENDING_LABEL,
  SNAILMAIL_SENDING_METHOD,
  buildInvalidAddressAlert,
  getPortalInvoiceSendingMethods,
  getSnailmailSendingMethodSelection,
  isSnailmailApplicable,
  planSnailmailLetters,
  prepareSnailmailLetterValues,
} from '../index';
import type { SnailmailMove, SnailmailSendMove } from '../index';

// Odoo 20 source: odoo-old/addons/snailmail_account/ (pinned 67611077d3ee)
//   models/res_partner.py           :7-12
//   models/account_move_send.py     :12-71
//   controllers/portal.py           :10-18
// Odoo tests (test_snailmail_on_invoice.py, test_pingen_send.py) are
// integration/ORM flows; these cases derive from the source decisions.

describe('snailmail sending method constants (res_partner.py:9-11, portal.py:14-17)', () => {
  test('exposes the method key and label', () => {
    expect(SNAILMAIL_SENDING_METHOD).toBe('snailmail');
    expect(SNAILMAIL_SENDING_LABEL).toBe('by Post');
  });

  test('selection entry for invoice_sending_method', () => {
    // :9-11 selection_add=[('snailmail', 'by Post')]
    expect(getSnailmailSendingMethodSelection()).toEqual(['snailmail', 'by Post']);
  });

  test('portal adds the snailmail sending method', () => {
    // :17 rendering_values['invoice_sending_methods'].update({'snailmail': _("by Post")})
    expect(getPortalInvoiceSendingMethods()).toEqual({ snailmail: 'by Post' });
  });
});

describe('buildInvalidAddressAlert (_get_alerts, account_move_send.py:12-29)', () => {
  const move = (overrides: Partial<SnailmailMove> = {}): SnailmailMove => ({
    id: 1n,
    name: 'INV/2024/0001',
    hasSnailmailSending: true,
    hasValidAddress: false,
    ...overrides,
  });

  test('returns null when no move is invalid for snailmail', () => {
    expect(buildInvalidAddressAlert([])).toBeNull();
    expect(buildInvalidAddressAlert([move({ hasValidAddress: true })])).toBeNull();
  });

  test('ignores moves not sending by snailmail', () => {
    expect(buildInvalidAddressAlert([move({ hasSnailmailSending: false })])).toBeNull();
  });

  test('one invalid move produces a danger alert', () => {
    // :21-28 level is danger when exactly one invalid move
    expect(buildInvalidAddressAlert([move()])).toEqual({
      key: 'snailmail_account_partner_invalid_address',
      level: 'danger',
      message:
        'The partners on the following invoices have no valid address, ' +
        'so those invoices will not be sent: INV/2024/0001',
      actionText: 'View Invoice(s)',
      actionName: 'Check Invoice(s)',
      invalidMoveIds: [1n],
      invalidMoveNames: ['INV/2024/0001'],
    });
  });

  test('several invalid moves produce a warning and list names', () => {
    const alert = buildInvalidAddressAlert([
      move({ id: 1n, name: 'INV/1' }),
      move({ id: 2n, name: 'INV/2' }),
    ]);
    expect(alert?.level).toBe('warning');
    expect(alert?.message).toBe(
      'The partners on the following invoices have no valid address, ' +
        'so those invoices will not be sent: INV/1, INV/2',
    );
    expect(alert?.invalidMoveIds).toEqual([1n, 2n]);
    expect(alert?.invalidMoveNames).toEqual(['INV/1', 'INV/2']);
  });

  test('filters to invalid snailmail moves and preserves order', () => {
    const alert = buildInvalidAddressAlert([
      move({ id: 1n, name: 'A', hasSnailmailSending: false }),
      move({ id: 2n, name: 'B', hasValidAddress: true }),
      move({ id: 3n, name: 'C' }),
      move({ id: 4n, name: 'D' }),
    ]);
    expect(alert?.invalidMoveIds).toEqual([3n, 4n]);
    expect(alert?.level).toBe('warning');
  });
});

describe('prepareSnailmailLetterValues (_prepare_snailmail_letter_values, :34-42)', () => {
  test('builds the letter values for a move', () => {
    expect(
      prepareSnailmailLetterValues({
        partnerId: 10n,
        moveId: 20n,
        companyId: 30n,
        reportTemplateId: 40n,
      }),
    ).toEqual({
      partnerId: 10n,
      model: 'account.move',
      resId: 20n,
      companyId: 30n,
      reportTemplateId: 40n,
    });
  });
});

describe('isSnailmailApplicable (_is_applicable_to_move, :47-52)', () => {
  test('snailmail applicability follows address validity', () => {
    // :49-50 return self.env['snailmail.letter']._is_valid_address(move.partner_id)
    expect(isSnailmailApplicable('snailmail', true)).toBe(true);
    expect(isSnailmailApplicable('snailmail', false)).toBe(false);
  });

  test('non-snailmail methods delegate to super', () => {
    // :52 return super()._is_applicable_to_move(...)
    expect(isSnailmailApplicable('email', true)).toBeNull();
    expect(isSnailmailApplicable('email', false)).toBeNull();
  });
});

describe('planSnailmailLetters (_hook_if_success, :54-71)', () => {
  const move = (overrides: Partial<SnailmailSendMove> = {}): SnailmailSendMove => ({
    id: 1n,
    partnerId: 10n,
    companyId: 30n,
    reportTemplateId: 40n,
    hasSnailmailSending: true,
    hasValidAddress: true,
    authorUserId: 99n,
    ...overrides,
  });

  test('plans a letter for a valid snailmail move', () => {
    // :60-70 create letter with author_user_id or current user, then print
    expect(planSnailmailLetters([move()], 7n)).toEqual([
      {
        userId: 99n,
        values: {
          partnerId: 10n,
          model: 'account.move',
          resId: 1n,
          companyId: 30n,
          reportTemplateId: 40n,
        },
      },
    ]);
  });

  test('falls back to the current user when author is missing', () => {
    // :65 move_data.get('author_user_id') or self.env.user.id
    expect(planSnailmailLetters([move({ authorUserId: null })], 7n)[0]?.userId).toBe(7n);
  });

  test('skips moves not sending by snailmail or without valid address', () => {
    expect(
      planSnailmailLetters(
        [
          move({ id: 1n, hasSnailmailSending: false }),
          move({ id: 2n, hasValidAddress: false }),
          move({ id: 3n }),
        ],
        7n,
      ).map((plan) => plan.values.resId),
    ).toEqual([3n]);
  });

  test('keeps input order and plans each matching move', () => {
    const plans = planSnailmailLetters(
      [move({ id: 5n }), move({ id: 2n, hasSnailmailSending: false }), move({ id: 3n })],
      7n,
    );
    expect(plans.map((plan) => plan.values.resId)).toEqual([5n, 3n]);
  });

  test('returns nothing when no move qualifies', () => {
    expect(planSnailmailLetters([move({ hasValidAddress: false })], 7n)).toEqual([]);
    expect(planSnailmailLetters([], 7n)).toEqual([]);
  });
});
