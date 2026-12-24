import { describe, expect, test } from 'bun:test';

import {
  AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT,
  extendAbTestingSmsWinnerSelection,
} from '../index';
import type { SmsWinnerSelection } from '../index';

// Odoo 20 source: odoo-old/addons/mass_mailing_crm_sms/models/utm.py
//   ab_testing_sms_winner_selection selection_add :11-12.
// mass_mailing_crm_sms ships no tests; cases derive from the source and from
// the base selection defined by mass_mailing_sms/utm_campaign.py:21-24.

const SMS_BASE: readonly SmsWinnerSelection[] = [
  ['manual', 'Manual'],
  ['clicks_ratio', 'Highest Click Rate'],
];

describe('AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT (utm.py:12)', () => {
  test('adds the crm_lead_count Leads option', () => {
    expect(AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT).toEqual(['crm_lead_count', 'Leads']);
  });
});

describe('extendAbTestingSmsWinnerSelection (selection_add, utm.py:12)', () => {
  test('appends the CRM lead option to the SMS base selection', () => {
    // :12 selection_add=[('crm_lead_count', 'Leads')]; base is the SMS winner
    // selection from mass_mailing_sms/models/utm_campaign.py:21-24.
    expect(extendAbTestingSmsWinnerSelection(SMS_BASE)).toEqual([
      ['manual', 'Manual'],
      ['clicks_ratio', 'Highest Click Rate'],
      ['crm_lead_count', 'Leads'],
    ]);
  });

  test('preserves the base order', () => {
    const extended = extendAbTestingSmsWinnerSelection(SMS_BASE);
    expect(extended.map((option) => option[0])).toEqual([
      'manual',
      'clicks_ratio',
      'crm_lead_count',
    ]);
  });

  test('does not duplicate an already-present crm_lead_count option', () => {
    const alreadyExtended = [
      ...SMS_BASE,
      ['crm_lead_count', 'Leads'] as SmsWinnerSelection,
    ];
    expect(extendAbTestingSmsWinnerSelection(alreadyExtended)).toEqual([
      ['manual', 'Manual'],
      ['clicks_ratio', 'Highest Click Rate'],
      ['crm_lead_count', 'Leads'],
    ]);
  });

  test('works on an empty base selection', () => {
    expect(extendAbTestingSmsWinnerSelection([])).toEqual([['crm_lead_count', 'Leads']]);
  });

  test('returns a new array and does not mutate the base', () => {
    const base: SmsWinnerSelection[] = [['manual', 'Manual']];
    const extended = extendAbTestingSmsWinnerSelection(base);
    expect(extended).not.toBe(base);
    expect(base).toEqual([['manual', 'Manual']]);
  });

  test('copies base option tuples', () => {
    const base: SmsWinnerSelection[] = [['manual', 'Manual']];
    const extended = extendAbTestingSmsWinnerSelection(base);
    expect(extended[0]).not.toBe(base[0]);
    expect(extended[0]).toEqual(['manual', 'Manual']);
  });
});
