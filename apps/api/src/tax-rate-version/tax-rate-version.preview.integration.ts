import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';

import {
  COMPANY_A,
  COMPANY_B,
  createTaxRateVersionHarness,
  TAX_A,
  TAX_B,
} from './tax-rate-version.test-support';

import type { TaxRateVersionTestHarness } from './tax-rate-version.test-support';

/**
 * Preview behaviour on a real disposable PostgreSQL (see harness header).
 * Run explicitly with TAX_RATE_VERSION_TEST_ADMIN_URL set:
 *   bun test --check ./src/tax-rate-version/tax-rate-version.preview.integration.ts
 */
let harness: TaxRateVersionTestHarness;

beforeAll(async () => {
  harness = await createTaxRateVersionHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

beforeEach(async () => {
  await harness.seed();
});

describe('previewTaxRateVersionSplit', () => {
  test('returns the exact 10 -> 8 -> 10 segments and original state, without writing', async () => {
    const before = await harness.versionsOf(TAX_A);
    const preview = await harness.previewJulyDec();
    expect(preview.taxId).toBe(TAX_A);
    expect(preview.companyId).toBe(COMPANY_A);
    expect(preview.original).toEqual({
      versionId: BigInt(before[0]!.id),
      amountType: 'percent',
      amountDecimal: '10',
      effectiveFrom: null,
      effectiveTo: null,
    });
    expect(preview.segments).toEqual([
      {
        amountType: 'percent',
        amountDecimal: '10',
        effectiveFrom: null,
        effectiveTo: '2026-06-30',
      },
      {
        amountType: 'percent',
        amountDecimal: '8',
        effectiveFrom: '2026-07-01',
        effectiveTo: '2026-12-31',
      },
      {
        amountType: 'percent',
        amountDecimal: '10',
        effectiveFrom: '2027-01-01',
        effectiveTo: null,
      },
    ]);
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });

  test('rejects a tax with no rate versions and writes nothing', async () => {
    await harness.seed('10', 'percent', false);
    await expect(harness.previewJulyDec()).rejects.toMatchObject({ code: 'no_versions' });
    expect(await harness.versionsOf(TAX_A)).toEqual([]);
  });

  test('rejects an unsupported complex existing version list without writing', async () => {
    await harness.client.query('DELETE FROM account_tax_rate_version WHERE tax_id = 9101');
    await harness.insertVersion(TAX_A, '10', 'percent', null, '2026-06-30');
    await harness.insertVersion(TAX_A, '12', 'percent', '2026-07-01', null);
    const before = await harness.versionsOf(TAX_A);
    await expect(harness.previewJulyDec()).rejects.toMatchObject({ code: 'unsupported_preview' });
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });

  test('rejects invalid and out-of-domain proposed boundaries without writing', async () => {
    const before = await harness.versionsOf(TAX_A);
    await expect(
      harness.service.previewTaxRateVersionSplit({
        taxId: TAX_A,
        companyId: COMPANY_A,
        proposed: {
          amountDecimal: '8',
          amountType: 'percent',
          effectiveFrom: '2026-02-30',
          effectiveTo: '2026-12-31',
        },
      }),
    ).rejects.toMatchObject({ code: 'invalid_date' });
    await expect(
      harness.service.previewTaxRateVersionSplit({
        taxId: TAX_A,
        companyId: COMPANY_A,
        proposed: {
          amountDecimal: '8',
          amountType: 'percent',
          effectiveFrom: '0001-01-01',
          effectiveTo: '0001-06-30',
        },
      }),
    ).rejects.toMatchObject({ code: 'preview_out_of_domain' });
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });

  test('a proposed amount with scale beyond the DECIMAL column limit is rejected, not truncated', async () => {
    const before = await harness.versionsOf(TAX_A);
    const tooMuchScale = '0.' + '1'.repeat(17_000);
    await expect(
      harness.service.previewTaxRateVersionSplit({
        taxId: TAX_A,
        companyId: COMPANY_A,
        proposed: {
          amountDecimal: tooMuchScale,
          amountType: 'percent',
          effectiveFrom: '2026-07-01',
          effectiveTo: '2026-12-31',
        },
      }),
    ).rejects.toMatchObject({ code: 'unrepresentable_amount' });
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });

  test('company scope mismatch fails and never touches the other company tax', async () => {
    const mine = await harness.versionsOf(TAX_A);
    const other = await harness.versionsOf(TAX_B);
    await expect(harness.previewJulyDec(TAX_A, COMPANY_B)).rejects.toMatchObject({
      code: 'company_scope_mismatch',
    });
    await expect(harness.previewJulyDec(9999n, COMPANY_A)).rejects.toMatchObject({
      code: 'tax_not_found',
    });
    expect(await harness.versionsOf(TAX_A)).toEqual(mine);
    expect(await harness.versionsOf(TAX_B)).toEqual(other);
  });

  test('an original amount unrepresentable as a finite number fails closed without writing', async () => {
    await harness.seed('1e400', 'percent');
    const before = await harness.versionsOf(TAX_A);
    await expect(harness.previewJulyDec()).rejects.toMatchObject({
      code: 'unrepresentable_amount',
    });
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });
});
