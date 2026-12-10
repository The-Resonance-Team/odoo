import { describe, expect, test } from 'bun:test';

import {
  computeIsAutomatedProbability,
  computeProbabilityUpdates,
  computeWonStatus,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py:501-506
// (_compute_is_automated_probability), :508-516 (_compute_probabilities) and
// :562-570 (_compute_won_status).

describe('computeIsAutomatedProbability', () => {
  test('equal probabilities at two decimals are automated', () => {
    expect(computeIsAutomatedProbability({ probability: 33.49, automatedProbability: 33.49 })).toBe(
      true,
    );
    // float_compare rounds both sides at 2 digits before comparing.
    expect(
      computeIsAutomatedProbability({ probability: 33.494, automatedProbability: 33.49 }),
    ).toBe(true);
  });

  test('a manual override differs at two decimals', () => {
    expect(computeIsAutomatedProbability({ probability: 40, automatedProbability: 33.49 })).toBe(
      false,
    );
  });

  test('unset probabilities compare as zero', () => {
    expect(computeIsAutomatedProbability({ probability: null, automatedProbability: 0 })).toBe(
      true,
    );
    expect(computeIsAutomatedProbability({ probability: null, automatedProbability: null })).toBe(
      true,
    );
  });
});

describe('computeProbabilityUpdates', () => {
  const leadProbabilities = new Map([
    [1n, 33.49],
    [2n, 20.87],
    [3n, 50],
  ]);

  test('an automated lead aligns automated and manual probability', () => {
    expect(
      computeProbabilityUpdates({
        leads: [{ id: 1n, active: true, isAutomatedProbability: true }],
        leadProbabilities,
      }),
    ).toEqual([{ id: 1n, automatedProbability: 33.49, probability: 33.49 }]);
  });

  test('a manually overridden lead keeps its probability', () => {
    expect(
      computeProbabilityUpdates({
        leads: [{ id: 2n, active: true, isAutomatedProbability: false }],
        leadProbabilities,
      }),
    ).toEqual([{ id: 2n, automatedProbability: 20.87 }]);
  });

  test('an archived lead is never automated', () => {
    // `was_automated = lead.active and lead.is_automated_probability`
    expect(
      computeProbabilityUpdates({
        leads: [{ id: 3n, active: false, isAutomatedProbability: true }],
        leadProbabilities,
      }),
    ).toEqual([{ id: 3n, automatedProbability: 50 }]);
  });

  test('a lead without a computed probability is untouched', () => {
    expect(
      computeProbabilityUpdates({
        leads: [{ id: 4n, active: true, isAutomatedProbability: true }],
        leadProbabilities,
      }),
    ).toEqual([]);
  });
});

describe('computeWonStatus', () => {
  test('won needs probability 100 in a won stage', () => {
    expect(computeWonStatus({ active: true, probability: 100, stageIsWon: true })).toBe('won');
    expect(computeWonStatus({ active: true, probability: 100, stageIsWon: false })).toBe('pending');
    expect(computeWonStatus({ active: true, probability: 99.99, stageIsWon: true })).toBe(
      'pending',
    );
  });

  test('lost is archived at probability 0', () => {
    expect(computeWonStatus({ active: false, probability: 0, stageIsWon: false })).toBe('lost');
    expect(computeWonStatus({ active: true, probability: 0, stageIsWon: false })).toBe('pending');
    expect(computeWonStatus({ active: false, probability: 50, stageIsWon: false })).toBe('pending');
  });
});
