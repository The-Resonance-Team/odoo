import { describe, expect, test } from 'bun:test';

import { computeShowEnrichButton, type ShowEnrichButtonInput } from '../index';

// Odoo 20 source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py:19-25.

const base: ShowEnrichButtonInput = {
  active: true,
  emailFrom: 'lead@example.com',
  emailState: null,
  iapEnrichDone: false,
  revealId: null,
  probability: 20,
};

describe('computeShowEnrichButton', () => {
  test('an active lead with an email and no blocker shows the button', () => {
    expect(computeShowEnrichButton(base)).toBe(true);
  });

  test('an inactive lead hides it', () => {
    expect(computeShowEnrichButton({ ...base, active: false })).toBe(false);
  });

  test('a lead without email hides it', () => {
    expect(computeShowEnrichButton({ ...base, emailFrom: null })).toBe(false);
    expect(computeShowEnrichButton({ ...base, emailFrom: '' })).toBe(false);
  });

  test('an incorrect email state hides it', () => {
    expect(computeShowEnrichButton({ ...base, emailState: 'incorrect' })).toBe(false);
    expect(computeShowEnrichButton({ ...base, emailState: 'correct' })).toBe(true);
  });

  test('an already enriched lead hides it', () => {
    expect(computeShowEnrichButton({ ...base, iapEnrichDone: true })).toBe(false);
  });

  test('a lead with a reveal id hides it', () => {
    expect(computeShowEnrichButton({ ...base, revealId: 'clearbit-1' })).toBe(false);
    // An empty Char is False in Odoo, so it does not hide the button.
    expect(computeShowEnrichButton({ ...base, revealId: '' })).toBe(true);
  });

  test('only probability exactly 100 hides it', () => {
    expect(computeShowEnrichButton({ ...base, probability: 100 })).toBe(false);
    expect(computeShowEnrichButton({ ...base, probability: 99 })).toBe(true);
    expect(computeShowEnrichButton({ ...base, probability: 0 })).toBe(true);
    expect(computeShowEnrichButton({ ...base, probability: null })).toBe(true);
  });
});
