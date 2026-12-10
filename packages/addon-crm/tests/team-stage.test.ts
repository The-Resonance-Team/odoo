import { describe, expect, test } from 'bun:test';

import { computeStageId, computeTeamId } from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_team_id  :286-300
//   _compute_stage_id :339-343

const teamInput = {
  userId: 5n,
  teamId: 7n,
  teamMemberIds: [] as bigint[],
  teamLeaderId: null as bigint | null,
  defaultTeamId: 2n as bigint | null,
};

describe('computeTeamId', () => {
  test('no user keeps the current team', () => {
    expect(computeTeamId({ ...teamInput, userId: null, defaultTeamId: 2n })).toBe(7n);
  });

  test('a team member keeps the current team', () => {
    expect(computeTeamId({ ...teamInput, teamMemberIds: [6n, 5n] })).toBe(7n);
  });

  test('the team leader keeps the current team', () => {
    expect(computeTeamId({ ...teamInput, teamLeaderId: 5n })).toBe(7n);
  });

  test('a user outside the team is moved to the default team', () => {
    expect(computeTeamId({ ...teamInput, teamMemberIds: [6n], teamLeaderId: 8n })).toBe(2n);
  });

  test('no current team uses the default team', () => {
    expect(computeTeamId({ ...teamInput, teamId: null })).toBe(2n);
  });

  test('an empty default team clears the team', () => {
    expect(computeTeamId({ ...teamInput, defaultTeamId: null })).toBeNull();
  });
});

const stageInput = {
  stageId: 10n as bigint | null,
  stageTeamIds: [] as bigint[],
  teamId: 7n as bigint | null,
  foundStageId: 1n as bigint | null,
};

describe('computeStageId', () => {
  test('a stage without team restriction is kept', () => {
    expect(computeStageId(stageInput)).toBe(10n);
  });

  test('a stage restricted to the lead team is kept', () => {
    expect(computeStageId({ ...stageInput, stageTeamIds: [8n, 7n] })).toBe(10n);
  });

  test('a stage restricted to other teams is replaced', () => {
    expect(computeStageId({ ...stageInput, stageTeamIds: [8n] })).toBe(1n);
  });

  test('a missing stage is replaced', () => {
    expect(computeStageId({ ...stageInput, stageId: null })).toBe(1n);
  });

  test('no team keeps a restricted stage', () => {
    expect(computeStageId({ ...stageInput, teamId: null, stageTeamIds: [8n] })).toBe(10n);
  });

  test('the found stage may be empty', () => {
    expect(computeStageId({ ...stageInput, stageId: null, foundStageId: null })).toBeNull();
  });
});
