// Ports crm.lead._sort_by_confidence_level (crm_lead.py:1923-1945). The
// merge case follows test_crm_lead_merge.py's documented lead order.
import { describe, expect, test } from 'bun:test';

import { compareLeadsByConfidence, sortLeadsByConfidence, type ConfidenceLead } from '../index';

function lead(id: bigint, values: Partial<ConfidenceLead> = {}): ConfidenceLead {
  return { id, type: 'lead', active: true, stageSequence: 1, probability: 0, ...values };
}

describe('crm.lead._sort_by_confidence_level (crm_lead.py:1923-1945)', () => {
  test('ascending puts the most confident lead last', () => {
    const low = lead(1n);
    const high = lead(2n, { stageSequence: 10, probability: 80 });
    expect(sortLeadsByConfidence([high, low]).map((item) => item.id)).toEqual([1n, 2n]);
  });

  test('reverse puts the most confident lead first', () => {
    const low = lead(1n);
    const high = lead(2n, { stageSequence: 10, probability: 80 });
    expect(sortLeadsByConfidence([low, high], true).map((item) => item.id)).toEqual([2n, 1n]);
  });

  test('an opportunity beats a lead, and both beat an inactive lead', () => {
    const inactive = lead(1n, { active: false });
    const plain = lead(2n);
    const opportunity = lead(3n, { type: 'opportunity' });
    expect(
      sortLeadsByConfidence([inactive, plain, opportunity], true).map((item) => item.id),
    ).toEqual([3n, 2n, 1n]);
  });

  test('an inactive opportunity is still valid', () => {
    const inactiveOpportunity = lead(1n, { type: 'opportunity', active: false });
    const activeLead = lead(2n);
    expect(
      sortLeadsByConfidence([activeLead, inactiveOpportunity], true).map((item) => item.id),
    ).toEqual([1n, 2n]);
  });

  test('stage sequence, then probability decide', () => {
    const a = lead(1n, { stageSequence: 3, probability: 10 });
    const b = lead(2n, { stageSequence: 5, probability: 1 });
    const c = lead(3n, { stageSequence: 5, probability: 90 });
    expect(sortLeadsByConfidence([a, b, c], true).map((item) => item.id)).toEqual([3n, 2n, 1n]);
  });

  test('the negated id breaks ties: higher id first ascending, lower first reversed', () => {
    const first = lead(10n);
    const second = lead(20n);
    expect(sortLeadsByConfidence([first, second]).map((item) => item.id)).toEqual([20n, 10n]);
    expect(sortLeadsByConfidence([first, second], true).map((item) => item.id)).toEqual([10n, 20n]);
  });

  test('the merge test lead order: sequence 30, 3, 1, 1, then no stage', () => {
    // test_crm_lead_merge.py: lead_w_contact seq=30, lead_w_email seq=3,
    // lead_1 seq=1, lead_w_partner_company seq=1, lead_w_partner seq=False.
    const contact = lead(5n, { stageSequence: 30 });
    const email = lead(4n, { stageSequence: 3 });
    const one = lead(3n);
    const company = lead(2n);
    const partner = lead(1n, { stageSequence: 0 });
    const sorted = sortLeadsByConfidence([partner, company, one, email, contact], true);
    expect(sorted.map((item) => item.stageSequence)).toEqual([30, 3, 1, 1, 0]);
    expect(sorted[0].id).toBe(5n);
  });

  test('the comparator is antisymmetric', () => {
    const a = lead(1n, { stageSequence: 2 });
    const b = lead(2n, { stageSequence: 3 });
    expect(compareLeadsByConfidence(a, b)).toBe(-1);
    expect(compareLeadsByConfidence(b, a)).toBe(1);
    expect(compareLeadsByConfidence(a, a)).toBe(0);
  });
});
