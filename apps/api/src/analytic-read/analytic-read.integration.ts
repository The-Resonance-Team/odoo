import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { AnalyticDistributionError } from '@odoo/addon-analytic';

import { createAnalyticReadHarness, type AnalyticReadHarness } from './analytic-read.test-support';

/**
 * Analytic read behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with ANALYTIC_READ_TEST_ADMIN_URL set:
 *   bun test --check ./src/analytic-read/analytic-read.integration.ts
 */
let harness: AnalyticReadHarness;

beforeAll(async () => {
  harness = await createAnalyticReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('AnalyticReadService on disposable PostgreSQL', () => {
  test('normalizes the stored distribution: sorted ids, merged combinations, rounded', async () => {
    const model = await harness.service.getDistributionModel({
      id: harness.modelAId,
      companyId: harness.companyAId,
    });
    expect(model).not.toBeNull();
    expect(model?.distribution).toEqual({ '1,2': 100 });
    expect(model?.accountIds).toEqual([harness.account1Id, harness.account2Id]);
    expect(model?.accounts.map((account) => account.id)).toEqual([
      harness.account1Id,
      harness.account2Id,
    ]);
    expect(model?.companyId).toBe(harness.companyAId);
  });

  test('percentages are rounded at the analytic precision', async () => {
    const model = await harness.service.getDistributionModel({
      id: harness.modelRoundingId,
    });
    expect(model?.distribution).toEqual({ '1': 33.33, '4': 66.67 });
  });

  test('the sum check is opt-in: a partial stored distribution reads by default', async () => {
    const model = await harness.service.getDistributionModel({ id: harness.modelPartialId });
    expect(model?.distribution).toEqual({ '1': 50 });
    await expect(
      harness.service.getDistributionModel({
        id: harness.modelPartialId,
        requiredRootPlanIds: [harness.rootPlan1Id],
      }),
    ).rejects.toMatchObject({ code: 'sum-not-100' });
  });

  test('required root plans are validated per plan', async () => {
    const model = await harness.service.getDistributionModel({
      id: harness.modelA2Id,
      requiredRootPlanIds: [harness.rootPlan1Id],
    });
    expect(model?.distribution).toEqual({ '1': 60, '4': 40 });
    await expect(
      harness.service.getDistributionModel({
        id: harness.modelA2Id,
        requiredRootPlanIds: [harness.rootPlan2Id],
      }),
    ).rejects.toMatchObject({ code: 'sum-not-100' });
  });

  test('rootPlanId resolves a sub-plan account to its root plan', async () => {
    const model = await harness.service.getDistributionModel({
      id: harness.modelRootId,
      requiredRootPlanIds: [harness.rootPlan1Id],
    });
    expect(model?.distribution).toEqual({ '5': 100 });
    await expect(
      harness.service.getDistributionModel({
        id: harness.modelRootId,
        requiredRootPlanIds: [harness.childPlan1Id],
      }),
    ).rejects.toMatchObject({ code: 'sum-not-100' });
  });

  test('an unknown account fails closed with the addon error', async () => {
    let caught: unknown;
    try {
      await harness.service.getDistributionModel({
        id: harness.modelUnknownId,
        companyId: harness.companyCId,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AnalyticDistributionError);
    expect((caught as AnalyticDistributionError).code).toBe('unknown-account');
  });

  test('an account of another company is not leaked into the catalog', async () => {
    await expect(
      harness.service.getDistributionModel({
        id: harness.modelCrossCompanyId,
        companyId: harness.companyCId,
      }),
    ).rejects.toMatchObject({ code: 'unknown-account' });
  });

  test('not found and out-of-company ids read as null', async () => {
    expect(await harness.service.getDistributionModel({ id: 999_999_999n })).toBeNull();
    expect(
      await harness.service.getDistributionModel({
        id: harness.modelBId,
        companyId: harness.companyAId,
      }),
    ).toBeNull();
    expect(
      await harness.service.getDistributionModel({
        id: harness.modelAId,
        companyId: harness.companyBId,
      }),
    ).toBeNull();
    expect(
      await harness.service.getDistributionModel({
        id: harness.modelSharedId,
        companyId: harness.companyAId,
      }),
    ).not.toBeNull();
  });

  test('the paged list is company-scoped and ordered by id', async () => {
    const page = await harness.service.listDistributionModels({
      companyId: harness.companyAId,
      limit: 2,
    });
    // Five Company A models plus the shared one; Company B/C models are out.
    expect(page.total).toBe(6);
    expect(page.items).toHaveLength(2);
    const ids = page.items.map((item) => item.id);
    expect(ids).toEqual([...ids].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)));
    const all = await harness.service.listDistributionModels({
      companyId: harness.companyAId,
      limit: 200,
    });
    const allIds = all.items.map((item) => item.id);
    expect(allIds).toContain(harness.modelSharedId);
    expect(allIds).not.toContain(harness.modelBId);
    expect(allIds).not.toContain(harness.modelUnknownId);
    const companyB = await harness.service.listDistributionModels({
      companyId: harness.companyBId,
    });
    expect(companyB.total).toBe(2);
  });

  test('malformed input fails before touching the database', async () => {
    await expect(harness.service.getDistributionModel({ id: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
    await expect(harness.service.listDistributionModels({ limit: 201 })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });
});
