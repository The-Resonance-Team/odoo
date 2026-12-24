import { describe, expect, test } from 'bun:test';

import {
  checkPickingMandatoryPlans,
  findMissingMandatoryPlanNames,
  formatMandatoryPlansError,
  getAnalyticDistribution,
  getAnalyticMoveDomain,
  getValidMovesDomain,
  MANDATORY_ANALYTIC_PLANS_ERROR,
  prepareAnalyticLineValues,
  pythonListRepr,
  selectMovesForAnalyticCreation,
  shouldCreateAnalyticMove,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_stock_account/models/stock_move.py
// (pinned 67611077d3ee):
//   _create_analytic_move         :11-14
//   _get_analytic_distribution    :16-18
//   _prepare_analytic_line_values :20-25
//   _get_valid_moves_domain       :27-28
//   _prepare_analytic_lines       :30-43
// The addon tests (tests/test_analytics.py) exercise the ORM and analytic-line
// generation; the pure expectations below come from those tests where they
// assert a decision: a project plan distributes the line (:72-73), a missing
// mandatory plan raises (test_mandatory_analytic_plan_picking).

describe('getValidMovesDomain (_get_valid_moves_domain, :27-28)', () => {
  test('only the moves whose picking has a project', () => {
    // :28: return [('picking_id.project_id', '!=', False)]
    expect(getValidMovesDomain()).toEqual([
      { field: 'picking_id.project_id', operator: '!=', value: false },
    ]);
  });

  test('each call returns a fresh array', () => {
    expect(getValidMovesDomain()).not.toBe(getValidMovesDomain());
  });
});

describe('getAnalyticMoveDomain (_create_analytic_move domain, :13)', () => {
  test('a move without a picking or with a project picking', () => {
    // :13: Domain.OR([[('picking_id', '=', False)], self._get_valid_moves_domain()])
    expect(getAnalyticMoveDomain()).toEqual({
      op: 'or',
      operands: [
        [{ field: 'picking_id', operator: '=', value: false }],
        [{ field: 'picking_id.project_id', operator: '!=', value: false }],
      ],
    });
  });
});

describe('shouldCreateAnalyticMove (_create_analytic_move, :11-14)', () => {
  const move = {
    analyticCosts: true,
    pickingId: 3n,
    pickingProjectId: 7n,
  };

  test('a move of a picking with a project is kept', () => {
    expect(shouldCreateAnalyticMove(move)).toBe(true);
  });

  test('a picking without a project is dropped', () => {
    // :13: the OR domain matches neither leaf
    expect(shouldCreateAnalyticMove({ ...move, pickingProjectId: null })).toBe(false);
  });

  test('a move without a picking is kept', () => {
    // :13: [('picking_id', '=', False)] matches
    expect(
      shouldCreateAnalyticMove({ analyticCosts: true, pickingId: null, pickingProjectId: null }),
    ).toBe(true);
  });

  test('a picking type without analytic costs drops the move first', () => {
    // :12: self.filtered(lambda move: move.picking_type_id.analytic_costs)
    expect(shouldCreateAnalyticMove({ ...move, analyticCosts: false })).toBe(false);
    expect(
      shouldCreateAnalyticMove({
        analyticCosts: false,
        pickingId: null,
        pickingProjectId: 7n,
      }),
    ).toBe(false);
  });
});

describe('selectMovesForAnalyticCreation (:12-14)', () => {
  test('keeps the matching moves in their original order', () => {
    const moves = [
      { id: 1, analyticCosts: true, pickingId: 3n, pickingProjectId: 7n },
      { id: 2, analyticCosts: false, pickingId: 3n, pickingProjectId: 7n },
      { id: 3, analyticCosts: true, pickingId: 4n, pickingProjectId: null },
      { id: 4, analyticCosts: true, pickingId: null, pickingProjectId: null },
    ];
    expect(selectMovesForAnalyticCreation(moves).map((move) => move.id)).toEqual([1, 4]);
  });

  test('an empty selection stays empty', () => {
    expect(selectMovesForAnalyticCreation([])).toEqual([]);
  });
});

describe('getAnalyticDistribution (_get_analytic_distribution, :16-18)', () => {
  test('the project distribution wins', () => {
    // :17-18: distribution or super()._get_analytic_distribution()
    expect(getAnalyticDistribution({ '1,2': 100 }, { '3': 100 })).toEqual({ '1,2': 100 });
  });

  test('an empty project distribution falls back, like a falsy dict', () => {
    expect(getAnalyticDistribution({}, { '3': 100 })).toEqual({ '3': 100 });
  });

  test('a missing project distribution falls back', () => {
    expect(getAnalyticDistribution(null, { '3': 100 })).toEqual({ '3': 100 });
  });

  test('no distribution at all stays empty', () => {
    // stock_account stock_move.py:395-396: the super distribution is {}.
    expect(getAnalyticDistribution(null, null)).toEqual({});
    expect(getAnalyticDistribution({}, undefined)).toEqual({});
  });
});

describe('prepareAnalyticLineValues (_prepare_analytic_line_values, :20-25)', () => {
  const baseValues = { name: 'WH/OUT/0001', category: 'other', amount: -300, unit_amount: 3 };

  test('a move with a picking is renamed and categorized as a picking entry', () => {
    // :22-24: res['name'] = self.picking_id.name; res['category'] = 'picking_entry'
    expect(prepareAnalyticLineValues(baseValues, 'WH/OUT/0001')).toEqual({
      ...baseValues,
      name: 'WH/OUT/0001',
      category: 'picking_entry',
    });
  });

  test('a move without a picking keeps the base values', () => {
    // :22: if self.picking_id
    expect(prepareAnalyticLineValues(baseValues, null)).toEqual(baseValues);
  });

  test('the base values are not mutated', () => {
    prepareAnalyticLineValues(baseValues, 'WH/OUT/0002');
    expect(baseValues).toEqual({
      name: 'WH/OUT/0001',
      category: 'other',
      amount: -300,
      unit_amount: 3,
    });
  });

  test('the picking values override existing ones', () => {
    const values = prepareAnalyticLineValues({ name: 'old', category: 'other' }, 'WH/IN/0001');
    expect(values).toEqual({ name: 'WH/IN/0001', category: 'picking_entry' });
  });
});

describe('findMissingMandatoryPlanNames (_prepare_analytic_lines, :36)', () => {
  const plans = [
    { name: 'Plan 1', columnName: 'x_plan1_id' },
    { name: 'Plan 2', columnName: 'x_plan2_id' },
  ];

  test('no missing plan when every column is set', () => {
    expect(findMissingMandatoryPlanNames({ x_plan1_id: 1n, x_plan2_id: 2n }, plans)).toEqual([]);
  });

  test('a plan whose project column is empty is missing', () => {
    // test_mandatory_analytic_plan_picking: the plan removed from the project
    // is required on the picking project.
    expect(findMissingMandatoryPlanNames({ x_plan1_id: null, x_plan2_id: 2n }, plans)).toEqual([
      'Plan 1',
    ]);
  });

  test('a zero id is falsy, like an empty many2one', () => {
    expect(findMissingMandatoryPlanNames({ x_plan1_id: 0n, x_plan2_id: 2n }, plans)).toEqual([
      'Plan 1',
    ]);
  });

  test('missing names keep the mandatory plan order', () => {
    expect(findMissingMandatoryPlanNames({}, plans)).toEqual(['Plan 1', 'Plan 2']);
  });
});

describe('checkPickingMandatoryPlans (:32-37)', () => {
  const input = {
    hasAnalyticLineValues: true,
    pickingId: 3n,
    project: { x_plan1_id: null, x_plan2_id: 2n },
    mandatoryPlans: [
      { name: 'Plan 1', columnName: 'x_plan1_id' },
      { name: 'Plan 2', columnName: 'x_plan2_id' },
    ],
  };

  test('the missing plan is reported for a picking with prepared lines', () => {
    expect(checkPickingMandatoryPlans(input)).toEqual(['Plan 1']);
  });

  test('nothing is checked without prepared lines', () => {
    // :32: if res and self.picking_id
    expect(checkPickingMandatoryPlans({ ...input, hasAnalyticLineValues: false })).toEqual([]);
  });

  test('nothing is checked without a picking', () => {
    expect(checkPickingMandatoryPlans({ ...input, pickingId: null })).toEqual([]);
  });
});

describe('formatMandatoryPlansError (:38-42)', () => {
  test('the plan names render like a Python list', () => {
    // :40: missing_plan_names=missing_plan_names is interpolated with %s
    expect(pythonListRepr(['Plan 1', 'Plan 2'])).toBe("[\'Plan 1\', \'Plan 2\']");
  });

  test('an empty list', () => {
    expect(pythonListRepr([])).toBe('[]');
  });

  test('quotes follow Python repr', () => {
    expect(pythonListRepr(["it\'s"])).toBe('["it\'s"]');
    expect(pythonListRepr(['a\'b"c'])).toBe("['a\\'b\"c']");
  });

  test('both placeholders are substituted', () => {
    // :39 already quotes the placeholder: '...%s...' renders as ''['Plan 1']' ...'
    expect(formatMandatoryPlansError(['Plan 1'], 'Project')).toBe(
      "'['Plan 1']' analytic plan(s) required on the project 'Project' linked to the stock picking.",
    );
    expect(MANDATORY_ANALYTIC_PLANS_ERROR).toContain('%(missing_plan_names)s');
    expect(MANDATORY_ANALYTIC_PLANS_ERROR).toContain('%(project_name)s');
  });

  test("a translated template is the caller's", () => {
    expect(
      formatMandatoryPlansError(
        ['Plan 1'],
        'Projet',
        'Plans %(missing_plan_names)s sur %(project_name)s',
      ),
    ).toBe("Plans ['Plan 1'] sur Projet");
  });
});
