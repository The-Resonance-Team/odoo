import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { createCrmLeadReadHarness, type CrmLeadReadHarness } from './crm-lead-read.harness';

/**
 * CRM lead read behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with CRM_LEAD_READ_TEST_ADMIN_URL set:
 *   bun test --check ./test/crm-lead-read/crm-lead-read.integration.ts
 */
let harness: CrmLeadReadHarness;

beforeAll(async () => {
  harness = await createCrmLeadReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('CrmLeadReadService on disposable PostgreSQL', () => {
  test('a lead with a stage and team reads the normalized aggregate', async () => {
    const lead = await harness.service.getLead({ id: harness.leadWithStageAndTeamId });
    expect(lead).toMatchObject({
      id: harness.leadWithStageAndTeamId,
      name: 'Big deal',
      type: 'opportunity',
      active: true,
      stage: {
        id: harness.stageId,
        name: 'Qualified',
        sequence: 2,
        fold: false,
        isWon: false,
      },
      team: { id: harness.teamId, name: 'Direct Sales', active: true },
      probability: {
        probability: 40,
        automatedProbability: 40,
        // _compute_is_automated_probability: equal at two decimals.
        isAutomated: true,
        // _compute_won_status: 40 in a non-won stage is pending.
        wonStatus: 'pending',
        storedWonStatus: 'pending',
      },
      revenue: {
        // _compute_prorated_revenue: 250.5 * 40 / 100.
        proratedRevenue: 100.2,
      },
    });
    expect(Number(lead?.revenue.expectedRevenue)).toBe(250.5);
    expect(Number(lead?.revenue.storedProratedRevenue)).toBe(100.2);
  });

  test('a lead without a team reads a null team and a manual probability', async () => {
    const lead = await harness.service.getLead({ id: harness.leadWithoutTeamId });
    expect(lead).toMatchObject({
      id: harness.leadWithoutTeamId,
      name: 'Inbound lead',
      type: 'lead',
      active: true,
      stage: { id: harness.stageId },
      team: null,
      probability: {
        probability: 30,
        automatedProbability: 60,
        // The stored probability differs from the automated one: manual.
        isAutomated: false,
        wonStatus: 'pending',
      },
      revenue: {
        expectedRevenue: null,
        // Unset revenue reads as zero.
        proratedRevenue: 0,
        storedProratedRevenue: null,
      },
    });
  });

  test('a not-found id reads as null', async () => {
    expect(await harness.service.getLead({ id: 999_999_999n })).toBeNull();
  });

  test('the requested language resolves the translated stage and team names', async () => {
    const lead = await harness.service.getLead({
      id: harness.leadWithStageAndTeamId,
      language: 'vi_VN',
    });
    expect(lead?.stage?.name).toBe('Đủ điều kiện');
    expect(lead?.team?.name).toBe('Bán hàng trực tiếp');
  });

  test('malformed input fails before touching the database', async () => {
    await expect(harness.service.getLead({ id: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });
});
