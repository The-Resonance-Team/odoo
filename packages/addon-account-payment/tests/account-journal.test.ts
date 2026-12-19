import { describe, expect, test } from 'bun:test';

import { checkJournalUnlink } from '../index';

// Odoo 20 source: odoo-old/addons/account_payment/models/account_journal.py.

describe('checkJournalUnlink (account_journal.py:10-21)', () => {
  test('a journal linked to a payment provider is blocked', () => {
    expect(
      checkJournalUnlink(false, [{ displayName: 'Stripe' }, { displayName: 'PayPal' }]),
    ).toEqual({ blocked: true, linkedProviderNames: ['Stripe', 'PayPal'] });
  });

  test('a forced delete or no linked provider is allowed', () => {
    expect(checkJournalUnlink(true, [{ displayName: 'Stripe' }])).toEqual({
      blocked: false,
      linkedProviderNames: [],
    });
    expect(checkJournalUnlink(false, [])).toEqual({
      blocked: false,
      linkedProviderNames: [],
    });
  });
});
