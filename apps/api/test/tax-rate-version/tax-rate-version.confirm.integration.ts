import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';

import {
  TaxRateVersionSplitError,
  type TaxRateVersionSplitService,
} from '../../src/tax-rate-version/tax-rate-version-split.service';
import { COMPANY_A, createTaxRateVersionHarness, TAX_A, TAX_B } from './tax-rate-version.harness';

import type { TaxRateVersionTestHarness } from './tax-rate-version.harness';
import type { TaxRateVersionSplitPreview } from '../../src/tax-rate-version/tax-rate-version.types';

/**
 * Confirmation behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with TAX_RATE_VERSION_TEST_ADMIN_URL set:
 *   bun test --check ./test/tax-rate-version/tax-rate-version.confirm.integration.ts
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

async function currentDate(): Promise<string> {
  const rows = (await harness.client.query<{ today: string }>('SELECT CURRENT_DATE::text AS today'))
    .rows;
  return rows[0]!.today;
}

/** Calendar day offset from an ISO date, in UTC to avoid local-time drift. */
function dayOffset(isoDate: string, offset: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

describe('confirmTaxRateVersionSplit', () => {
  test('unconfirmed input is rejected and writes nothing', async () => {
    const preview = await harness.previewJulyDec();
    const before = await harness.versionsOf(TAX_A);
    await expect(
      harness.service.confirmTaxRateVersionSplit(preview, { confirmed: false } as never),
    ).rejects.toMatchObject({ code: 'confirmation_required' });
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });

  test('confirmed 10 -> 8 -> 10 persists the exact inclusive three segments', async () => {
    const preview = await harness.previewJulyDec();
    const result = await harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true });
    expect(result.segments[0]!.versionId).toBe(preview.original.versionId);
    expect(await harness.versionsOf(TAX_A)).toEqual([
      {
        id: preview.original.versionId.toString(),
        amount_type: 'percent',
        amount: '10',
        effective_from: null,
        effective_to: '2026-06-30',
      },
      {
        id: result.segments[1]!.versionId.toString(),
        amount_type: 'percent',
        amount: '8',
        effective_from: '2026-07-01',
        effective_to: '2026-12-31',
      },
      {
        id: result.segments[2]!.versionId.toString(),
        amount_type: 'percent',
        amount: '10',
        effective_from: '2027-01-01',
        effective_to: null,
      },
    ]);
    expect(await harness.versionsOf(TAX_B)).toHaveLength(1);
    // AC4: account_tax.amount stays the Odoo-compatible current column and
    // holds the amount of the segment in effect today.
    const today = await currentDate();
    const current = preview.segments.find(
      (s) =>
        (s.effectiveFrom === null || s.effectiveFrom <= today) &&
        (s.effectiveTo === null || s.effectiveTo >= today),
    );
    expect(await harness.amountOf(TAX_A)).toBe(current!.amountDecimal);
  });

  test('a window containing today sets account_tax.amount to the proposed rate', async () => {
    // Dates are relative to the database current date, so the assertion holds
    // whenever the suite runs; amounts 10 (before) / 7 (during) / 10 (after)
    // make a wrong segment choice visible.
    const today = await currentDate();
    const preview = await harness.service.previewTaxRateVersionSplit({
      taxId: TAX_A,
      companyId: COMPANY_A,
      proposed: {
        amountDecimal: '7',
        amountType: 'percent',
        effectiveFrom: dayOffset(today, -5),
        effectiveTo: dayOffset(today, 5),
      },
    });
    expect(await harness.amountOf(TAX_A)).toBe('10');
    await harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true });
    expect(await harness.amountOf(TAX_A)).toBe('7');
  });

  test('a future-only window leaves account_tax.amount on the current rate', async () => {
    const today = await currentDate();
    const preview = await harness.service.previewTaxRateVersionSplit({
      taxId: TAX_A,
      companyId: COMPANY_A,
      proposed: {
        amountDecimal: '7',
        amountType: 'percent',
        effectiveFrom: dayOffset(today, 30),
        effectiveTo: dayOffset(today, 60),
      },
    });
    await harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true });
    expect(await harness.amountOf(TAX_A)).toBe('10');
  });

  test('a tampered preview segment is rejected and writes nothing', async () => {
    const preview: TaxRateVersionSplitPreview = await harness.previewJulyDec();
    const tampered: TaxRateVersionSplitPreview = {
      ...preview,
      segments: [
        { ...preview.segments[0]!, amountDecimal: '99' },
        preview.segments[1]!,
        preview.segments[2]!,
      ],
    };
    const before = await harness.versionsOf(TAX_A);
    await expect(
      harness.service.confirmTaxRateVersionSplit(tampered, { confirmed: true }),
    ).rejects.toBeInstanceOf(TaxRateVersionSplitError);
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });

  test('stale preview: a change after preview cannot be overwritten', async () => {
    const preview = await harness.previewJulyDec();
    await harness.client.query(
      'UPDATE account_tax_rate_version SET amount = 11 WHERE tax_id = 9101',
    );
    await expect(
      harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true }),
    ).rejects.toMatchObject({ code: 'stale_preview' });
    const rows = await harness.versionsOf(TAX_A);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: '11', effective_from: null, effective_to: null });
    expect(await harness.amountOf(TAX_A)).toBe('10');
  });

  test('replayed confirmation cannot apply twice', async () => {
    const preview = await harness.previewJulyDec();
    await harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true });
    const afterFirst = await harness.versionsOf(TAX_A);
    await expect(
      harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true }),
    ).rejects.toMatchObject({ code: 'stale_preview' });
    expect(await harness.versionsOf(TAX_A)).toEqual(afterFirst);
    expect(afterFirst).toHaveLength(3);
  });

  test('concurrent confirmations: exactly one wins, the loser cannot overwrite', async () => {
    const p8 = await harness.previewJulyDec();
    const p9 = await harness.service.previewTaxRateVersionSplit({
      taxId: TAX_A,
      companyId: COMPANY_A,
      proposed: {
        amountDecimal: '9',
        amountType: 'percent',
        effectiveFrom: '2026-07-01',
        effectiveTo: '2026-12-31',
      },
    });
    const settled = await Promise.allSettled([
      harness.service.confirmTaxRateVersionSplit(p8, { confirmed: true }),
      harness.service.confirmTaxRateVersionSplit(p9, { confirmed: true }),
    ]);
    const fulfilled = settled.filter((r) => r.status === 'fulfilled');
    const rejected = settled.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const reason = (rejected[0] as PromiseRejectedResult).reason;
    expect(reason).toBeInstanceOf(TaxRateVersionSplitError);
    expect(['stale_preview', 'constraint_violation']).toContain(reason.code);
    const winner = (
      fulfilled[0] as PromiseFulfilledResult<
        Awaited<ReturnType<TaxRateVersionSplitService['confirmTaxRateVersionSplit']>>
      >
    ).value;
    const rows = await harness.versionsOf(TAX_A);
    expect(rows).toHaveLength(3);
    expect(rows[1]).toMatchObject({
      amount: winner.segments[1]!.amountDecimal,
      effective_from: '2026-07-01',
      effective_to: '2026-12-31',
    });
    expect(rows[0]).toMatchObject({ amount: '10', effective_to: '2026-06-30' });
    expect(rows[2]).toMatchObject({ amount: '10', effective_from: '2027-01-01' });
  }, 60_000);

  test('a failure mid-transaction rolls back every change', async () => {
    // Deterministic fault through the fixture database only: the insert of
    // the proposed segment raises, after the original row was updated in
    // the same transaction. No production fault hook exists.
    await harness.client.query(`
      CREATE OR REPLACE FUNCTION taxsplit_fail_proposed() RETURNS trigger AS $fn$
      BEGIN RAISE EXCEPTION 'taxsplit test fault' USING ERRCODE = 'P0001'; END;
      $fn$ LANGUAGE plpgsql;
      CREATE TRIGGER taxsplit_fail_proposed
      BEFORE INSERT ON account_tax_rate_version
      FOR EACH ROW WHEN (NEW.effective_from = DATE '2026-07-01')
      EXECUTE FUNCTION taxsplit_fail_proposed();
    `);
    try {
      const preview = await harness.previewJulyDec();
      const before = await harness.versionsOf(TAX_A);
      await expect(
        harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true }),
      ).rejects.toBeInstanceOf(TaxRateVersionSplitError);
      expect(await harness.versionsOf(TAX_A)).toEqual(before);
      expect(await harness.amountOf(TAX_A)).toBe('10');
    } finally {
      await harness.client.query(`
        DROP TRIGGER IF EXISTS taxsplit_fail_proposed ON account_tax_rate_version;
        DROP FUNCTION IF EXISTS taxsplit_fail_proposed();
      `);
    }
  }, 60_000);

  test('high-precision original amount survives without loss in before and after segments', async () => {
    const exact = '10.12345678901234567890123456789';
    await harness.seed(exact, 'percent');
    const preview = await harness.previewJulyDec();
    expect(preview.original.amountDecimal).toBe(exact);
    expect(preview.segments[0]!.amountDecimal).toBe(exact);
    expect(preview.segments[2]!.amountDecimal).toBe(exact);
    await harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true });
    const rows = await harness.versionsOf(TAX_A);
    expect(rows.map((r) => r.amount)).toEqual([exact, '8', exact]);
  });

  test('proposed exact decimal text beyond JS number precision is rejected, never rounded or stored', async () => {
    const before = await harness.versionsOf(TAX_A);
    await expect(
      harness.service.previewTaxRateVersionSplit({
        taxId: TAX_A,
        companyId: COMPANY_A,
        proposed: {
          amountDecimal: '10.12345678901234567890123456789',
          amountType: 'percent',
          effectiveFrom: '2026-07-01',
          effectiveTo: '2026-12-31',
        },
      }),
    ).rejects.toMatchObject({ code: 'unrepresentable_amount' });
    expect(await harness.versionsOf(TAX_A)).toEqual(before);
  });

  test('proposed exact decimal text representable in a JS number is stored byte-for-byte as given', async () => {
    const preview = await harness.service.previewTaxRateVersionSplit({
      taxId: TAX_A,
      companyId: COMPANY_A,
      proposed: {
        amountDecimal: '10.123456789012346',
        amountType: 'percent',
        effectiveFrom: '2026-07-01',
        effectiveTo: '2026-12-31',
      },
    });
    expect(preview.segments[1]!.amountDecimal).toBe('10.123456789012346');
    await harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true });
    const rows = await harness.versionsOf(TAX_A);
    expect(rows.map((r) => r.amount)).toEqual(['10', '10.123456789012346', '10']);
  });

  test('stored huge amount survives preview and confirm byte-for-byte in before and after segments', async () => {
    const exact = '987654321234567890.123456789';
    await harness.seed(exact, 'percent');
    const preview = await harness.previewJulyDec();
    expect(preview.original.amountDecimal).toBe(exact);
    expect(preview.segments[0]!.amountDecimal).toBe(exact);
    expect(preview.segments[2]!.amountDecimal).toBe(exact);
    await harness.service.confirmTaxRateVersionSplit(preview, { confirmed: true });
    const rows = await harness.versionsOf(TAX_A);
    expect(rows.map((r) => r.amount)).toEqual([exact, '8', exact]);
  });
});
