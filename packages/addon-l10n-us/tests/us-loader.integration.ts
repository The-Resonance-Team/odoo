import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { loadUsTaxes, UsLoadError } from '@odoo/addon-l10n-us';

import { createUsLoaderHarness, type UsLoaderHarness } from './harness';

let harness: UsLoaderHarness;

beforeAll(async () => {
  harness = await createUsLoaderHarness();
}, 300_000);

afterAll(async () => {
  await harness?.cleanup();
}, 60_000);

const EMPTY = {
  taxGroups: 0,
  tags: 0,
  accounts: 0,
  fiscalPositions: 0,
  fiscalPositionTaxes: 0,
  taxes: 0,
  repartitionLines: 0,
  rateVersions: 0,
  identifiers: 0,
};

async function identifierTarget(name: string): Promise<bigint> {
  const row = await harness.prisma.externalIdentifier.findUniqueOrThrow({
    where: {
      module_name: { module: 'account', name: `${harness.companyId.toString()}_${name}` },
    },
  });
  if (row.recordId === null) throw new Error(`dangling identifier ${name}`);
  return row.recordId;
}

describe('US loader on disposable PostgreSQL', () => {
  test('fresh load creates the tax closure, groups, positions, links and defaults', async () => {
    const result = await loadUsTaxes(harness.prisma, { companyId: harness.companyId });
    expect(result.created).toEqual({
      taxGroups: 23,
      tags: 0,
      accounts: 2,
      fiscalPositions: 2,
      fiscalPositionTaxes: 46,
      taxes: 46,
      repartitionLines: 184,
      rateVersions: 46,
      identifiers: 73,
    });
    expect(result.existing).toEqual(EMPTY);
    // 2 state-dependent default taxes + 12 account defaults outside the
    // closure + the production WIP stock sidecar + 2 account tag
    // references on the closure accounts.
    expect(result.warnings).toHaveLength(17);
    expect(result.warnings).toContain(
      'account_tag_unresolved:account_account_us_tax_paid:account.account_tag_non_applicable',
    );
    expect(result.warnings).toContain(
      'company_default_skipped_state_dependent:account_sale_tax_id',
    );
    expect(result.warnings).toContain(
      'company_account_default_unresolved:receivableAccountId:account_account_us_receivable',
    );

    const companyAccount = await harness.prisma.companyAccount.findUniqueOrThrow({
      where: { companyId: harness.companyId },
    });
    expect(companyAccount.accountFiscalCountryId).toBe(harness.usCountryId);
    expect(companyAccount.chartTemplate).toBe('us');
    expect(companyAccount.angloSaxonAccounting).toBe(true);
    expect(companyAccount.accountSaleTaxId).toBeNull();
    expect(companyAccount.accountPurchaseTaxId).toBeNull();

    const versions = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_rate_version v
       JOIN account_tax t ON t.id = v.tax_id WHERE t.company_id = $1`,
      [harness.companyId.toString()],
    );
    expect(versions.rows[0]!.n).toBe('46');

    // ADR 0012: the US localization enables its default option.
    const options = await harness.prisma.companyTaxOption.findMany({
      where: { companyId: harness.companyId, enabled: true },
      select: { optionId: true },
    });
    expect(options.map((o) => o.optionId)).toEqual(['us-keep-zero-tax-lines']);

    // No l10n_us_account sidecar rows are created by the chart data.
    const sidecars = await harness.prisma.accountTaxL10nUsAccount.count();
    expect(sidecars).toBe(0);

    // Exact decimal text survives: 4.225 is stored, not rounded. It
    // appears twice (one sale tax and one purchase tax).
    const decimal = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax WHERE amount = 4.225 AND company_id = $1`,
      [harness.companyId.toString()],
    );
    expect(decimal.rows[0]!.n).toBe('2');
  });

  test('identical replay creates nothing and reuses every row', async () => {
    const replay = await loadUsTaxes(harness.prisma, { companyId: harness.companyId });
    expect(replay.created).toEqual(EMPTY);
    expect(replay.existing).toEqual({
      taxGroups: 23,
      tags: 0,
      accounts: 2,
      fiscalPositions: 2,
      fiscalPositionTaxes: 46,
      taxes: 46,
      repartitionLines: 184,
      rateVersions: 46,
      identifiers: 0,
    });
  });

  test('changed stored tax throws unsupported_reload_state and writes nothing', async () => {
    const taxId = await identifierTarget('account_tax_us_sale_6');
    await harness.pg.query(`UPDATE account_tax SET amount = 99 WHERE id = $1`, [taxId.toString()]);
    let caught: unknown;
    try {
      await loadUsTaxes(harness.prisma, { companyId: harness.companyId });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(UsLoadError);
    expect((caught as UsLoadError).code).toBe('unsupported_reload_state');
    const stillNinetyNine = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax WHERE amount = 99`,
    );
    expect(stillNinetyNine.rows[0]!.n).toBe('1');
    await harness.pg.query(`UPDATE account_tax SET amount = 6 WHERE id = $1`, [taxId.toString()]);
  });

  test('unknown company and fiscal-country mismatch fail closed', async () => {
    await expect(loadUsTaxes(harness.prisma, { companyId: 999999999n })).rejects.toMatchObject({
      code: 'company_not_found',
    });
    await expect(
      loadUsTaxes(harness.prisma, { companyId: harness.otherCountryCompanyId }),
    ).rejects.toMatchObject({ code: 'fiscal_country_mismatch' });
  });
});
