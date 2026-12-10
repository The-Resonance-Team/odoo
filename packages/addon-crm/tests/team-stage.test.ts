import { describe, expect, test } from 'bun:test';

import { computeStageId, computeTeamId } from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_team_id  :286-300
//   _compute_stage_id :339-343

const teamInput = {
  userId: 5,
  teamId: 7,
  teamMemberIds: [] as number[],
  teamLeaderId: null as number | null,
  defaultTeamId: 2 as number | null,
};

describe('computeTeamId', () => {
  test('no user keeps the current team', () => {
    expect(computeTeamId({ ...teamInput, userId: null, defaultTeamId: 2 })).toBe(7);
  });

  test('a team member keeps the current team', () => {
    expect(computeTeamId({ ...teamInput, teamMemberIds: [6, 5] })).toBe(7);
  });

  test('the team leader keeps the current team', () => {
    expect(computeTeamId({ ...teamInput, teamLeaderId: 5 })).toBe(7);
  });

  test('a user outside the team is moved to the default team', () => {
    expect(computeTeamId({ ...teamInput, teamMemberIds: [6], teamLeaderId: 8 })).toBe(2);
  });

  test('no current team uses the default team', () => {
    expect(computeTeamId({ ...teamInput, teamId: null })).toBe(2);
  });

  test('an empty default team clears the team', () => {
    expect(computeTeamId({ ...teamInput, defaultTeamId: null })).toBeNull();
  });
});

const stageInput = {
  stageId: 10 as number | null,
  stageTeamIds: [] as number[],
  teamId: 7 as number | null,
  foundStageId: 1 as number | null,
};

describe('computeStageId', () => {
  test('a stage without team restriction is kept', () => {
    expect(computeStageId(stageInput)).toBe(10);
  });

  test('a stage restricted to the lead team is kept', () => {
    expect(computeStageId({ ...stageInput, stageTeamIds: [8, 7] })).toBe(10);
  });

  test('a stage restricted to other teams is replaced', () => {
    expect(computeStageId({ ...stageInput, stageTeamIds: [8] })).toBe(1);
  });

  test('a missing stage is replaced', () => {
    expect(computeStageId({ ...stageInput, stageId: null })).toBe(1);
  });

  test('no team keeps a restricted stage', () => {
    expect(computeStageId({ ...stageInput, teamId: null, stageTeamIds: [8] })).toBe(10);
  });

  test('the found stage may be empty', () => {
    expect(computeStageId({ ...stageInput, stageId: null, foundStageId: null })).toBeNull();
  });
});
