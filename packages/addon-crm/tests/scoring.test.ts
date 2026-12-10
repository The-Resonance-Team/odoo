import { describe, expect, test } from 'bun:test';

import { computeNaiveBayesProbabilities, type ScoringFrequency, type ScoringLead } from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py:2174-2352
// (_pls_get_naive_bayes_probabilities) and :2641-2656
// (_pls_get_won_lost_total_count). Odoo's own ORM cases are
// odoo-old/addons/crm/tests/test_crm_pls.py; here the ORM reads are inputs.

const base = { wonStageIds: [99], firstTeamlessStageId: 10 } as const;

function lead(id: number, teamId: number, values: ScoringLead['values']): ScoringLead {
  return { id, teamId, values };
}

function frequency(
  variable: string,
  value: string,
  wonCount: number,
  lostCount: number,
  teamId: number | null,
): ScoringFrequency {
  return { variable, value, wonCount, lostCount, teamId };
}

const twoTeams: readonly ScoringFrequency[] = [
  frequency('stage_id', '10', 1, 1, 1),
  frequency('stage_id', '11', 1, 0, 1),
  frequency('stage_id', '10', 9, 1, 2),
  frequency('stage_id', '11', 1, 9, 2),
];

describe('computeNaiveBayesProbabilities', () => {
  test('a lead in a won stage is 100', () => {
    const result = computeNaiveBayesProbabilities({
      ...base,
      leads: [lead(1, 1, [['stage_id', 99]])],
      frequencies: [],
    });
    expect(result.probabilities.get(1)).toBe(100);
  });

  test('a lead without a stage is 0', () => {
    const result = computeNaiveBayesProbabilities({
      ...base,
      leads: [lead(1, 1, [['country_id', 'BE']])],
      frequencies: [frequency('country_id', 'BE', 1, 1, 1)],
    });
    expect(result.probabilities.get(1)).toBe(0);
  });

  test('each team scores with its own frequencies', () => {
    const result = computeNaiveBayesProbabilities({
      ...base,
      leads: [lead(1, 1, [['stage_id', 11]]), lead(2, 2, [['stage_id', 11]])],
      frequencies: twoTeams,
    });
    // Team 1: 0.5 * 1 vs 0.5 * 0 -> 100, clamped to 99.99.
    expect(result.probabilities.get(1)).toBe(99.99);
    // Team 2: 0.9 * 1/9 vs 0.1 * 9 -> 0.1 -> 10.
    expect(result.probabilities.get(2)).toBe(10);
  });

  test('an unknown team uses the aggregate of all frequencies', () => {
    const result = computeNaiveBayesProbabilities({
      ...base,
      leads: [lead(3, 77, [['stage_id', 11]])],
      frequencies: twoTeams,
    });
    // pWon 10/12, pLost 2/12; stage 11 pW 2/10, pL 9/2 -> 2/11 = 18.18%.
    expect(result.probabilities.get(3)).toBe(18.18);
  });

  test('a team without won or lost counts is skipped', () => {
    const result = computeNaiveBayesProbabilities({
      ...base,
      leads: [lead(4, 3, [['stage_id', 10]])],
      frequencies: [frequency('stage_id', '10', 0, 5, 3)],
    });
    expect(result.probabilities.has(4)).toBe(false);
  });

  test('tags under 50 won or lost records are ignored', () => {
    const scoring = [frequency('stage_id', '10', 9, 1, 1), frequency('stage_id', '11', 1, 9, 1)];
    const below = computeNaiveBayesProbabilities({
      ...base,
      leads: [
        lead(5, 1, [
          ['stage_id', 11],
          ['tag_id', 7],
        ]),
      ],
      frequencies: [
        ...scoring,
        frequency('tag_id', '7', 10, 1, 1),
        frequency('tag_id', '8', 1, 10, 1),
      ],
    });
    expect(below.probabilities.get(5)).toBe(10);

    const atThreshold = computeNaiveBayesProbabilities({
      ...base,
      leads: [
        lead(5, 1, [
          ['stage_id', 11],
          ['tag_id', 7],
        ]),
      ],
      frequencies: [
        ...scoring,
        frequency('tag_id', '7', 50, 5, 1),
        frequency('tag_id', '8', 50, 10, 1),
      ],
    });
    // tag 7: pW 50/100, pL 5/15 -> 0.05 vs 0.3 -> 1/7 = 14.29%.
    expect(atThreshold.probabilities.get(5)).toBe(14.29);
  });

  test('booleans look up Python str() spellings', () => {
    const result = computeNaiveBayesProbabilities({
      ...base,
      leads: [
        lead(6, 1, [
          ['stage_id', 11],
          ['email_state', false],
        ]),
      ],
      frequencies: [
        frequency('stage_id', '10', 4, 4, 1),
        frequency('stage_id', '11', 3, 1, 1),
        frequency('email_state', 'False', 3, 1, 1),
        frequency('email_state', 'True', 1, 3, 1),
      ],
    });
    // A false email_state matches 'False', not JS 'false': 0.28125 / 0.3125.
    expect(result.probabilities.get(6)).toBe(90);
  });

  test('probability is clamped to ]0, 100[', () => {
    const low = computeNaiveBayesProbabilities({
      ...base,
      leads: [lead(7, 1, [['stage_id', 11]])],
      frequencies: [frequency('stage_id', '10', 1, 1, 1), frequency('stage_id', '11', 0, 100, 1)],
    });
    expect(low.probabilities.get(7)).toBe(0.01);
  });

  test('a zero score total is a division by zero, as in Python', () => {
    expect(() =>
      computeNaiveBayesProbabilities({
        ...base,
        leads: [lead(8, 1, [['stage_id', 11]])],
        frequencies: [frequency('stage_id', '10', 1, 1, 1), frequency('stage_id', '11', 0, 0, 1)],
      }),
    ).toThrow('division by zero');
  });

  test('tooltip scores follow the Odoo formulas', () => {
    const result = computeNaiveBayesProbabilities({
      ...base,
      leads: [
        lead(9, 1, [
          ['stage_id', 11],
          ['country_id', 'BE'],
        ]),
      ],
      frequencies: [
        frequency('stage_id', '10', 4, 4, 1),
        frequency('stage_id', '11', 3, 1, 1),
        frequency('country_id', 'BE', 1, 3, 1),
      ],
      tooltipLeadId: 9,
    });
    // stage: 1 - pLost = 1 - 0.25; country: pW / (pW + pL) = 1 / 2.
    expect(result.probabilities.get(9)).toBe(75);
    expect(result.tooltip?.probability).toBe(75);
    expect(result.tooltip?.scores).toEqual([
      { score: 0.75, field: 'stage_id', value: 11 },
      { score: 0.5, field: 'country_id', value: 'BE' },
    ]);
  });
});
