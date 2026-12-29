import { describe, expect, test } from 'bun:test';

import { AB_TESTING_SMS_WINNER_SELECTION_SALE_ADDITIONS } from '../index';
import type { SelectionOption } from '../index';

// Odoo 20 source: odoo-old/addons/mass_mailing_sale_sms/models/utm.py
//   ab_testing_sms_winner_selection selection_add :12-15.
// Odoo tests: mass_mailing_sale_sms ships none. The values mirror the sale
// winners mass_mailing_sale adds to ab_testing_winner_selection (utm.py:12-15)
// and the SMS A/B base selection comes from mass_mailing_sms
// (utm_campaign.py:27-30: manual, clicks_ratio).

describe('AB_TESTING_SMS_WINNER_SELECTION_SALE_ADDITIONS (utm.py:12-15)', () => {
  test('adds the sale quotation and revenue winners in Odoo order', () => {
    expect(AB_TESTING_SMS_WINNER_SELECTION_SALE_ADDITIONS).toEqual([
      ['sale_quotation_count', 'Quotations'],
      ['sale_invoiced_amount', 'Revenues'],
    ]);
  });

  test('exports a copy-safe readonly selection shape', () => {
    const additions: readonly SelectionOption[] = AB_TESTING_SMS_WINNER_SELECTION_SALE_ADDITIONS;
    expect(additions).toHaveLength(2);
    expect(additions[0][0]).toBe('sale_quotation_count');
    expect(additions[0][1]).toBe('Quotations');
    expect(additions[1][0]).toBe('sale_invoiced_amount');
    expect(additions[1][1]).toBe('Revenues');
  });
});
