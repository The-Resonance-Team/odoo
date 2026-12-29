// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/static/src/
//   interactions/crm_partner_assign.js and
//   website_builder/website_crm_partner_assign_option.js
import { describe, expect, test } from 'bun:test';

import {
  canConfirmInterestedPartner,
  checkAndParseDate,
  computeInterestedErrorDisplay,
  computeOpportunityTitle,
  computeStateVisibility,
  decideNextActivity,
  hasGoogleMapsApiKey,
} from '../index';

describe('computeOpportunityTitle (crm_partner_assign.js:22)', () => {
  test('the contact name fills an empty title', () => {
    expect(computeOpportunityTitle('Fry', '')).toBe("Fry's Opportunity");
    expect(computeOpportunityTitle('Fry', '   ')).toBe("Fry's Opportunity");
  });

  test('an existing title or no contact name keeps it empty', () => {
    expect(computeOpportunityTitle('Fry', 'Existing')).toBe('');
    expect(computeOpportunityTitle('', '')).toBe('');
  });
});

describe('computeStateVisibility (crm_partner_assign.js:24-28)', () => {
  test('the state shows only for the selected country', () => {
    expect(computeStateVisibility('5', 5)).toBe('block');
    expect(computeStateVisibility('4', 5)).toBe('none');
    expect(computeStateVisibility(null, 5)).toBe('none');
  });

  test('the loose comparison coerces the string', () => {
    expect(computeStateVisibility('', 0)).toBe('block');
  });
});

describe('interested form (crm_partner_assign.js:29-33, :139-146)', () => {
  test('the error style follows the failed confirmation', () => {
    expect(computeInterestedErrorDisplay(true)).toBe('block');
    expect(computeInterestedErrorDisplay(false)).toBe('');
  });

  test('both a comment and the contacted checkbox are required', () => {
    expect(canConfirmInterestedPartner('I take it', true)).toBe(true);
    expect(canConfirmInterestedPartner('', true)).toBe(false);
    expect(canConfirmInterestedPartner('I take it', false)).toBe(false);
  });
});

describe('checkAndParseDate (crm_partner_assign.js:105-112)', () => {
  const parseDate = (value: string) =>
    value === 'bad'
      ? { isValid: false, year: 2026 }
      : { isValid: true, year: Number(value.slice(0, 4)) };
  const serializeDate = (date: { year: number }) => `${date.year}-01-01`;

  test('a valid modern date is serialized', () => {
    expect(checkAndParseDate('2026', parseDate, serializeDate)).toBe('2026-01-01');
  });

  test('an invalid or pre-1900 date becomes false', () => {
    expect(checkAndParseDate('bad', parseDate, serializeDate)).toBe(false);
    expect(checkAndParseDate('1899', parseDate, serializeDate)).toBe(false);
    expect(checkAndParseDate('1900', parseDate, serializeDate)).toBe('1900-01-01');
  });
});

describe('decideNextActivity (crm_partner_assign.js:152-162)', () => {
  test('the summary and the delay are copied when present', () => {
    expect(
      decideNextActivity({ activitySummary: 'Call', delayCount: 2, delayUnit: 'days' }),
    ).toEqual({ summary: 'Call', delay: { unit: 'days', count: 2 } });
  });

  test('a zero delay is kept, like a truthy attribute string', () => {
    expect(
      decideNextActivity({ activitySummary: null, delayCount: 0, delayUnit: 'hours' }),
    ).toEqual({
      delay: { unit: 'hours', count: 0 },
    });
  });

  test('nothing selected decides nothing', () => {
    expect(
      decideNextActivity({ activitySummary: null, delayCount: null, delayUnit: null }),
    ).toEqual({});
  });
});

describe('hasGoogleMapsApiKey (website_crm_partner_assign_option.js:17-19)', () => {
  test('the api key is coerced to a boolean', () => {
    expect(hasGoogleMapsApiKey('key')).toBe(true);
    expect(hasGoogleMapsApiKey(false)).toBe(false);
    expect(hasGoogleMapsApiKey(null)).toBe(false);
    expect(hasGoogleMapsApiKey(undefined)).toBe(false);
  });
});
