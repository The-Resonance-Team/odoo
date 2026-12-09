import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { loadVnTaxes, VN_VAT_REDUCTION_WINDOWS, VnLoadError } from '@odoo/addon-l10n-vn';
import { computeAll } from '@odoo/pkg-tax';

import { compareVnCompute, type VnVector } from './compute-differential';
import { createVnLoaderHarness, type VnLoaderHarness } from './harness';
import odooVector from './vectors/odoo-vn.json';

let harness: VnLoaderHarness;

beforeAll(async () => {
  harness = await createVnLoaderHarness();
}, 300_000);

afterAll(async () => {
  await harness?.cleanup();
}, 60_000);

describe('VN loader on disposable PostgreSQL', () => {
  test('fresh load creates groups/tags/closure/accounts/taxes/lines/versions and defaults', async () => {
    const result = await loadVnTaxes(harness.prisma, { companyId: harness.companyId });
    expect(result.created).toEqual({
      taxGroups: 7,
      tags: 27,
      accounts: 5,
      taxes: 31,
      // 92 template lines + 4 Odoo default lines for each of the 8 group taxes.
      repartitionLines: 124,
      filiation: 16,
      // 26 taxes with one unbounded version + 5 taxes of the 8% family with
      // the six dated VAT reduction windows.
      rateVersions: 56,
      identifiers: 43,
    });
    expect(result.existing).toEqual({
      taxGroups: 0,
      tags: 0,
      accounts: 0,
      taxes: 0,
      repartitionLines: 0,
      filiation: 0,
      rateVersions: 0,
      identifiers: 0,
    });
    // Divergence warnings: 2 deferred skips + 14 unresolved account
    // defaults + production WIP (outside the tax closure) = 17.
    expect(result.warnings).toHaveLength(17);
    expect(result.warnings).toContain(
      'company_default_skipped_no_field:deferred_expense_account_id:chart2421',
    );
    expect(result.warnings).toContain(
      'company_default_skipped_no_field:deferred_revenue_account_id:chart33871',
    );

    const companyAccount = await harness.prisma.companyAccount.findUniqueOrThrow({
      where: { companyId: harness.companyId },
    });
    expect(companyAccount.accountFiscalCountryId).toBe(harness.vnCountryId);
    expect(companyAccount.chartTemplate).toBe('vn');
    expect(companyAccount.taxCalculationRoundingMethod).toBe('round_per_line');
    expect(companyAccount.accountSaleTaxId).not.toBeNull();
    expect(companyAccount.accountPurchaseTaxId).not.toBeNull();
    const saleTax = await harness.prisma.accountTax.findUniqueOrThrow({
      where: { id: companyAccount.accountSaleTaxId! },
    });
    expect(saleTax.typeTaxUse).toBe('sale');
    expect(Number(saleTax.amount)).toBe(10);
    const purchaseTax = await harness.prisma.accountTax.findUniqueOrThrow({
      where: { id: companyAccount.accountPurchaseTaxId! },
    });
    expect(purchaseTax.typeTaxUse).toBe('purchase');

    const tagCount = await harness.prisma.accountAccountTag.count({
      where: { applicability: 'taxes', countryId: harness.vnCountryId },
    });
    expect(tagCount).toBe(27);

    const versions = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_rate_version v
       JOIN account_tax t ON t.id = v.tax_id WHERE t.company_id = $1`,
      [harness.companyId.toString()],
    );
    expect(versions.rows[0]!.n).toBe('56');
    const unbounded = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_rate_version
       WHERE effective_from IS NULL AND effective_to IS NULL`,
    );
    expect(unbounded.rows[0]!.n).toBe('26');
    const dated = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_rate_version
       WHERE effective_from IS NOT NULL AND effective_to IS NOT NULL`,
    );
    expect(dated.rows[0]!.n).toBe('30');

    // 8% remains its own tax record (never merged into dated versions);
    // its versions are exactly the six documented legal windows.
    const sale8 = await harness.pg.query<{ id: string }>(
      "SELECT id::text AS id FROM account_tax WHERE company_id = $1 AND type_tax_use = 'sale' AND amount = 8",
      [harness.companyId.toString()],
    );
    expect(sale8.rows).toHaveLength(1);
    const windows = await harness.pg.query<{ from: string; to: string }>(
      `SELECT effective_from::text AS "from", effective_to::text AS "to"
       FROM account_tax_rate_version WHERE tax_id = $1 ORDER BY effective_from`,
      [sale8.rows[0]!.id],
    );
    expect(windows.rows.map((row) => [row.from, row.to])).toEqual(
      VN_VAT_REDUCTION_WINDOWS.map((w) => [w.effectiveFrom, w.effectiveTo]),
    );
  });

  test('identical replay creates nothing and reuses every row', async () => {
    const replay = await loadVnTaxes(harness.prisma, { companyId: harness.companyId });
    expect(replay.created).toEqual({
      taxGroups: 0,
      tags: 0,
      accounts: 0,
      taxes: 0,
      repartitionLines: 0,
      filiation: 0,
      rateVersions: 0,
      identifiers: 0,
    });
    expect(replay.existing.taxes).toBe(31);
    expect(replay.existing.taxGroups).toBe(7);
    expect(replay.existing.accounts).toBe(5);
    expect(replay.existing.tags).toBe(27);
    expect(replay.existing.repartitionLines).toBe(124);
    expect(replay.existing.rateVersions).toBe(56);
    expect(replay.existing.filiation).toBe(16);
  });

  test('changed stored tax throws unsupported_reload_state and writes nothing', async () => {
    await harness.pg.query(`UPDATE account_tax SET amount = 99 WHERE id = $1`, [
      (
        await harness.prisma.companyAccount.findUniqueOrThrow({
          where: { companyId: harness.companyId },
        })
      ).accountSaleTaxId!.toString(),
    ]);
    let caught: unknown;
    try {
      await loadVnTaxes(harness.prisma, { companyId: harness.companyId });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(VnLoadError);
    expect((caught as VnLoadError).code).toBe('unsupported_reload_state');
    const stillNinetyNine = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax WHERE amount = 99`,
    );
    expect(stillNinetyNine.rows[0]!.n).toBe('1');
  });

  test('unknown company and fiscal-country mismatch fail closed', async () => {
    await expect(loadVnTaxes(harness.prisma, { companyId: 999999999n })).rejects.toMatchObject({
      code: 'company_not_found',
    });
    await expect(
      loadVnTaxes(harness.prisma, { companyId: harness.otherCountryCompanyId }),
    ).rejects.toMatchObject({ code: 'fiscal_country_mismatch' });
  });

  test('loaded sale VAT materializes into pkg-tax computeAll', async () => {
    // Restore the amount mutated by the reload probe via raw SQL so the
    // materialization uses the bundle row (amount back to 10).
    await harness.pg.query(`UPDATE account_tax SET amount = 10 WHERE amount = 99`);
    const companyAccount = await harness.prisma.companyAccount.findUniqueOrThrow({
      where: { companyId: harness.companyId },
    });
    const tax = await harness.prisma.accountTax.findUniqueOrThrow({
      where: { id: companyAccount.accountSaleTaxId! },
      include: {
        repartitionLines: {
          orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
          include: { tags: { select: { accountAccountTagId: true } } },
        },
      },
    });
    const result = computeAll({
      priceUnit: 100,
      quantity: 1,
      roundingMethod: 'round_per_line',
      taxes: [
        {
          id: Number(tax.id),
          sequence: tax.sequence,
          amount: Number(tax.amount),
          amountType: 'percent',
          includeBaseAmount: tax.includeBaseAmount ?? false,
          repartitionLines: tax.repartitionLines.map((line) => ({
            id: Number(line.id),
            factorPercent: Number(line.factorPercent),
            repartitionType: line.repartitionType as 'base' | 'tax',
            documentType: line.documentType as 'invoice' | 'refund',
            accountId: line.accountId === null ? null : Number(line.accountId),
            tagIds: line.tags.map((t) => Number(t.accountAccountTagId)),
            sequence: line.sequence ?? 1,
          })),
        },
      ],
    });
    expect(result.taxesData?.[0]?.taxAmount).toBe(10);
  });

  test('every loaded tax computes the same numbers as Odoo', async () => {
    const identifiers = await harness.prisma.externalIdentifier.findMany({
      where: { module: 'account', name: { startsWith: `${harness.companyId.toString()}_` } },
      select: { name: true, recordId: true, modelName: true },
    });
    const prefixLength = harness.companyId.toString().length + 1;
    const idByXmlid = new Map(
      identifiers
        .filter((i) => i.modelName === 'account.tax' && i.recordId !== null)
        .map((i) => [i.name.slice(prefixLength), i.recordId!] as const),
    );
    const mismatches = await compareVnCompute({
      prisma: harness.prisma,
      vector: odooVector as unknown as VnVector,
      // Inside the final 8% VAT window (2025-07-01..2026-12-31), so every
      // loaded tax has an applicable version; Odoo itself has no dates.
      documentDate: '2026-01-15',
      idByXmlid,
      precisionRounding: (odooVector as unknown as { company: { currencyRounding: number } })
        .company.currencyRounding,
    });
    expect(mismatches).toEqual([]);
  }, 120_000);
});
