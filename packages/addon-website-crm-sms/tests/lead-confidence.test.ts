import { describe, expect, test } from 'bun:test';

import { selectSmsComposerLead, type SmsComposerLead } from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py
// _sort_by_confidence_level: :1923-1945 (key :1938-1943). website_crm_sms
// calls it with reverse=True on the leads filtered by phone
// (website_visitor.py:13 and :20). crm ships no test for the ordering itself;
// the cases below derive from the key and the docstring heuristics.

const MOBILE = '+1 555-555-5556';

/** A lead with every confidence key at a neutral value. */
function lead(overrides: Partial<SmsComposerLead> = {}): SmsComposerLead {
  return {
    id: 1,
    phone: MOBILE,
    type: 'lead',
    active: true,
    stageSequence: 1,
    probability: 10,
    ...overrides,
  };
}

describe('selectSmsComposerLead (phone filter + confidence order)', () => {
  test('keeps only the leads whose phone equals the visitor mobile', () => {
    // :13/:20: lead_ids.filtered(lambda l: l.phone == self.mobile)
    const selected = selectSmsComposerLead(
      [lead({ id: 1, phone: MOBILE }), lead({ id: 2, phone: '+1 555-555-5557' })],
      MOBILE,
    );
    expect(selected?.id).toBe(1);
  });

  test('an empty phone matches an empty mobile', () => {
    // Python False == False is true, and an empty Odoo Char is false.
    expect(selectSmsComposerLead([lead({ phone: false })], false)?.id).toBe(1);
  });

  test('an empty phone does not match a mobile', () => {
    expect(selectSmsComposerLead([lead({ phone: false })], MOBILE)).toBeUndefined();
  });

  test('no lead gives no selection', () => {
    expect(selectSmsComposerLead([], MOBILE)).toBeUndefined();
  });

  test('no matching lead gives no selection', () => {
    expect(selectSmsComposerLead([lead({ phone: '+1 555-555-5557' })], MOBILE)).toBeUndefined();
  });

  test('an active lead outranks an inactive lead', () => {
    // Key 1: type == 'opportunity' or active.
    const selected = selectSmsComposerLead(
      [
        lead({ id: 1, active: false, stageSequence: 99, probability: 99 }),
        lead({ id: 2, active: true, stageSequence: 0, probability: 0 }),
      ],
      MOBILE,
    );
    expect(selected?.id).toBe(2);
  });

  test('an inactive opportunity still outranks an active lead', () => {
    // Key 1 is true for any opportunity; key 2 prefers the opportunity.
    const selected = selectSmsComposerLead(
      [
        lead({ id: 1, type: 'opportunity', active: false, stageSequence: 0, probability: 0 }),
        lead({ id: 2, active: true, stageSequence: 99, probability: 99 }),
      ],
      MOBILE,
    );
    expect(selected?.id).toBe(1);
  });

  test('an opportunity outranks a lead', () => {
    const selected = selectSmsComposerLead(
      [
        lead({ id: 1, type: 'lead', stageSequence: 99, probability: 99 }),
        lead({ id: 2, type: 'opportunity', stageSequence: 0, probability: 0 }),
      ],
      MOBILE,
    );
    expect(selected?.id).toBe(2);
  });

  test('a higher stage sequence wins', () => {
    const selected = selectSmsComposerLead(
      [lead({ id: 1, stageSequence: 2 }), lead({ id: 2, stageSequence: 1 })],
      MOBILE,
    );
    expect(selected?.id).toBe(1);
  });

  test('a higher probability wins', () => {
    const selected = selectSmsComposerLead(
      [lead({ id: 1, probability: 20 }), lead({ id: 2, probability: 10 })],
      MOBILE,
    );
    expect(selected?.id).toBe(1);
  });

  test('a lower id wins the last tie', () => {
    // The fifth key is -id, so reverse=True puts the lower id first.
    const selected = selectSmsComposerLead([lead({ id: 2 }), lead({ id: 1 })], MOBILE);
    expect(selected?.id).toBe(1);
  });

  test('the input array is not reordered', () => {
    const leads = [lead({ id: 1, probability: 0 }), lead({ id: 2, probability: 99 })];
    selectSmsComposerLead(leads, MOBILE);
    expect(leads.map((item) => item.id)).toEqual([1, 2]);
  });
});
