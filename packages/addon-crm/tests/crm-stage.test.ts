import { describe, expect, test } from 'bun:test';

import {
  compareStages,
  computeIsWonWarning,
  getPipelineStages,
  getVisibleStagesDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_stage.py (85 lines).
// _order: :25, fold: :34-35, _get_visible_stages_domain: :39-42,
// _compute_team_count: :53-55, _onchange_is_won: :57-68.
// Stage data: odoo-old/addons/crm/data/crm_stage_data.xml.

describe('compareStages (_order, crm_stage.py:25)', () => {
  test('a lower sequence comes first', () => {
    expect(
      compareStages({ sequence: 1, name: 'New', id: 4n }, { sequence: 70, name: 'Won', id: 1n }),
    ).toBeLessThan(0);
    expect(
      compareStages({ sequence: 70, name: 'Won', id: 1n }, { sequence: 1, name: 'New', id: 4n }),
    ).toBeGreaterThan(0);
  });

  test('the same sequence is ordered by name', () => {
    expect(
      compareStages({ sequence: 3, name: 'Alpha', id: 9n }, { sequence: 3, name: 'Beta', id: 2n }),
    ).toBeLessThan(0);
  });

  test('the same sequence and name are ordered by id', () => {
    expect(
      compareStages({ sequence: 3, name: 'Same', id: 2n }, { sequence: 3, name: 'Same', id: 9n }),
    ).toBeLessThan(0);
    expect(
      compareStages({ sequence: 3, name: 'Same', id: 9n }, { sequence: 3, name: 'Same', id: 9n }),
    ).toBe(0);
  });

  test('a null sequence sorts last like PostgreSQL ASC', () => {
    expect(
      compareStages({ sequence: null, name: 'A', id: 1n }, { sequence: 0, name: 'B', id: 2n }),
    ).toBeGreaterThan(0);
    expect(
      compareStages({ sequence: 0, name: 'B', id: 2n }, { sequence: null, name: 'A', id: 1n }),
    ).toBeLessThan(0);
    expect(
      compareStages({ sequence: null, name: 'A', id: 1n }, { sequence: null, name: 'A', id: 2n }),
    ).toBeLessThan(0);
  });

  test('the Odoo stage data sorts into pipeline order', () => {
    // crm_stage_data.xml: New 1, Qualified 2, Proposition 3, Won 70.
    const stages = [
      { sequence: 70, name: 'Won', id: 4n },
      { sequence: 3, name: 'Proposition', id: 3n },
      { sequence: 1, name: 'New', id: 1n },
      { sequence: 2, name: 'Qualified', id: 2n },
    ];
    expect(stages.sort(compareStages).map((stage) => stage.name)).toEqual([
      'New',
      'Qualified',
      'Proposition',
      'Won',
    ]);
  });
});

describe('getPipelineStages (fold, crm_stage.py:34-35)', () => {
  test('folded stages leave the pipeline candidates and the rest keep _order', () => {
    // crm_lead.py:343 searches with ('fold', '=', False).
    const stages = [
      { sequence: 70, name: 'Won', id: 4n, fold: false },
      { sequence: 2, name: 'Qualified', id: 2n, fold: true },
      { sequence: 1, name: 'New', id: 1n, fold: null },
    ];
    expect(getPipelineStages(stages).map((stage) => stage.name)).toEqual(['New', 'Won']);
  });

  test('selection follows _stage_find order (sequence, id), not the record _order', () => {
    // crm_lead.py:1001 order='sequence, id'; the name must not reorder them.
    const stages = [
      { sequence: 3, name: 'Zulu', id: 2n, fold: false },
      { sequence: 3, name: 'Alpha', id: 9n, fold: false },
    ];
    expect(getPipelineStages(stages).map((stage) => stage.id)).toEqual([2n, 9n]);
  });

  test('an empty stage list stays empty', () => {
    expect(getPipelineStages([])).toEqual([]);
  });
});

describe('getVisibleStagesDomain (_get_visible_stages_domain, crm_stage.py:39-42)', () => {
  test('team stages and shared stages are both visible', () => {
    // :42 Domain("team_ids", "in", team_ids) | Domain("team_ids", "=", False).
    expect(getVisibleStagesDomain([3n, 7n])).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'team_ids', operator: 'in', value: [3n, 7n] },
        { op: 'condition', field: 'team_ids', operator: '=', value: false },
      ],
    });
  });

  test('no team ids keeps the shared-stage branch', () => {
    expect(getVisibleStagesDomain([])).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'team_ids', operator: 'in', value: [] },
        { op: 'condition', field: 'team_ids', operator: '=', value: false },
      ],
    });
  });
});

describe('computeIsWonWarning (_onchange_is_won, crm_stage.py:57-68)', () => {
  test('an existing stage warns about the probability recompute', () => {
    expect(computeIsWonWarning({ hasOrigin: true })).toEqual({
      title: 'Do you really want to update this stage?',
      message:
        "Changing the value of 'Is Won Stage' may induce a large number of operations, as the probabilities of opportunities in this stage will be recomputed on saving.",
    });
  });

  test('a new stage shows no warning', () => {
    // :59-61 return when there is no origin.
    expect(computeIsWonWarning({ hasOrigin: false })).toBeNull();
  });
});
