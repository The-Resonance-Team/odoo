import { describe, expect, test } from 'bun:test';

import { compareStageOrder, computeStageId } from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), maintenance.stage ordering at line 15 and
// maintenance.request._compute_stage_id at lines 390-423. Odoo case:
// addons/maintenance/tests/test_maintenance.py
// (test_10_equipment_request_category moves a request between stages).

describe('compareStageOrder (_order = "sequence, id", :15)', () => {
  test('sequence comes first, then id', () => {
    expect(compareStageOrder({ id: 2n, sequence: 10 }, { id: 9n, sequence: 20 })).toBe(-10);
    expect(compareStageOrder({ id: 9n, sequence: 10 }, { id: 2n, sequence: 10 })).toBe(1);
    expect(compareStageOrder({ id: 2n, sequence: 10 }, { id: 2n, sequence: 10 })).toBe(0);
  });
});

describe('computeStageId (_compute_stage_id, :390-423)', () => {
  // Team 1 has its own stages, the unassigned group holds stages 20/21 and
  // team 2 has stage 30. Group order is the read-group iteration order.
  const groups = [
    {
      teamId: 1n,
      stages: [
        { id: 10n, sequence: 2 },
        { id: 11n, sequence: 4 },
      ],
    },
    {
      teamId: null,
      stages: [
        { id: 20n, sequence: 1 },
        { id: 21n, sequence: 3 },
      ],
    },
    { teamId: 2n, stages: [{ id: 30n, sequence: 5 }] },
  ];

  test('a valid current stage is kept', () => {
    // Team 1 gets its stages plus the unassigned ones, sorted by sequence:
    // 20, 10, 21, 11. Stage 21 is valid.
    expect(computeStageId(groups, [{ teamId: 1n, stageId: 21n }])).toEqual([{ stageId: 21n }]);
  });

  test('an invalid current stage is replaced by the first valid one', () => {
    expect(computeStageId(groups, [{ teamId: 1n, stageId: 30n }])).toEqual([{ stageId: 20n }]);
  });

  test('a team without its own group gets the unassigned stages', () => {
    // Team 3 has no group: only 20 and 21 are valid, so 11 is replaced.
    expect(computeStageId(groups, [{ teamId: 3n, stageId: 11n }])).toEqual([{ stageId: 20n }]);
  });

  test('a request without a team gets every stage', () => {
    expect(computeStageId(groups, [{ teamId: null, stageId: 30n }])).toEqual([{ stageId: 30n }]);
    expect(computeStageId(groups, [{ teamId: null, stageId: null }])).toEqual([{ stageId: 20n }]);
  });

  test('no groups at all leaves the stage empty', () => {
    expect(computeStageId([], [{ teamId: 1n, stageId: 10n }])).toEqual([{ stageId: null }]);
  });

  // _read_group aggregates an id:recordset as ARRAY_AGG(id ORDER BY id)
  // (odoo/orm/models.py:339), so a group is id-ordered, and the stable sort
  // of equal sequences keeps the first id.
  test('equal sequences keep the id-ordered recordset order (stable sort)', () => {
    expect(
      computeStageId(
        [
          {
            teamId: null,
            stages: [
              { id: 20n, sequence: 1 },
              { id: 21n, sequence: 1 },
            ],
          },
        ],
        [{ teamId: null, stageId: null }],
      ),
    ).toEqual([{ stageId: 20n }]);
  });
});
