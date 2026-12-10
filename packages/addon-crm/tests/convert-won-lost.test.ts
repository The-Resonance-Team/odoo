import { describe, expect, test } from 'bun:test';

import {
  computeLostWriteValues,
  computeStageWonUpdates,
  computeUnarchiveValues,
  computeWonStageWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   action_set_won   :1057-1081
//   action_set_lost  :1051-1055
//   action_unarchive :1031-1040
// and odoo-old/addons/crm/models/crm_stage.py write :70-85.

describe('computeWonStageWrite (action_set_won, crm_lead.py:1057-1081)', () => {
  // The sales team stages of crm/tests/common.py:100-125: generic won 30,
  // team won 70.
  const wonStages = [
    { id: 2n, sequence: 30 },
    { id: 3n, sequence: 70 },
  ];

  test('the first won stage above the current sequence', () => {
    // Odoo case: test_crm_lead.py:560-579 (test_crm_lead_stages: from sequence 1,
    // the generic won stage 30 wins over the team won stage 70).
    expect(computeWonStageWrite({ currentStageSequence: 1, wonStages })).toEqual({
      stageId: 2n,
      probability: 100,
    });
  });

  test('a stage between two won stages takes the next one', () => {
    // The mixed pipeline example :1064-1071.
    expect(computeWonStageWrite({ currentStageSequence: 50, wonStages })).toEqual({
      stageId: 3n,
      probability: 100,
    });
  });

  test('a lead at the last won sequence keeps that stage', () => {
    // No strictly greater stage, the reversed search finds sequence 70 itself.
    expect(computeWonStageWrite({ currentStageSequence: 70, wonStages })).toEqual({
      stageId: 3n,
      probability: 100,
    });
  });

  test('a lead after every won stage takes the last one', () => {
    expect(computeWonStageWrite({ currentStageSequence: 80, wonStages })).toEqual({
      stageId: 3n,
      probability: 100,
    });
  });

  test('no won stage writes an empty stage', () => {
    // The empty recordset's id is False.
    expect(computeWonStageWrite({ currentStageSequence: 1, wonStages: [] })).toEqual({
      stageId: null,
      probability: 100,
    });
  });
});

describe('computeLostWriteValues (action_set_lost, crm_lead.py:1051-1055)', () => {
  // Odoo case: test_crm_lead_convert.py:526-529 (a lost lead is not converted)
  // and test_crm_lead.py:310-316 (a lost lead gets a closing date).
  test('the lost reason is written with probability 0', () => {
    expect(computeLostWriteValues(7n)).toEqual({
      lostReasonId: 7n,
      probability: 0,
      automatedProbability: 0,
    });
  });

  test('no lost reason stays empty', () => {
    expect(computeLostWriteValues(null)).toEqual({
      lostReasonId: null,
      probability: 0,
      automatedProbability: 0,
    });
  });
});

describe('computeUnarchiveValues (action_unarchive, crm_lead.py:1031-1040)', () => {
  test('a lost lead clears its reason and recomputes', () => {
    // :1035-1039 activated = inactive leads.
    // Odoo case: test_crm_lead_convert.py:138-139 (archive then unarchive).
    expect(computeUnarchiveValues({ active: false })).toEqual({
      restored: true,
      lostReasonId: null,
      recomputeProbability: true,
    });
  });

  test('an active lead changes nothing', () => {
    expect(computeUnarchiveValues({ active: true })).toEqual({ restored: false });
  });
});

describe('computeStageWonUpdates (crm_stage.py write:70-85)', () => {
  test('writing is_won is ignored without leads', () => {
    // :80-81 won_leads and vals.get('is_won').
    expect(computeStageWonUpdates({ isWon: true, leadCount: 0 })).toEqual({ action: 'none' });
  });

  test('a stage that stops being won recomputes probabilities', () => {
    // :83-84 won_leads._compute_probabilities().
    expect(computeStageWonUpdates({ isWon: false, leadCount: 3 })).toEqual({
      action: 'recompute',
    });
  });

  test('a stage that becomes won forces probability 100', () => {
    // :81-82 won_leads.write({'probability': 100, 'automated_probability': 100}).
    expect(computeStageWonUpdates({ isWon: true, leadCount: 3 })).toEqual({
      action: 'forceWon',
      probability: 100,
      automatedProbability: 100,
    });
  });

  test('a write without is_won does nothing', () => {
    // :79 if 'is_won' in vals.
    expect(computeStageWonUpdates({ isWon: undefined, leadCount: 3 })).toEqual({ action: 'none' });
  });
});
