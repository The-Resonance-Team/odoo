import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { loadUkTaxes, UkLoadError } from '@odoo/addon-l10n-uk';
import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

import { createUkLoaderHarness, type UkLoaderHarness } from './harness';

let harness: UkLoaderHarness;

beforeAll(async () => {
  harness = await createUkLoaderHarness();
}, 300_000);

afterAll(async () => {
  await harness?.cleanup();
}, 60_000);

const EMPTY = {
  taxGroups: 0,
  countryGroups: 0,
  tags: 0,
  accounts: 0,
  fiscalPositions: 0,
  fiscalPositionTaxes: 0,
  taxes: 0,
  repartitionLines: 0,
  filiation: 0,
  alternatives: 0,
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

describe('UK loader on disposable PostgreSQL', () => {
  test('fresh load creates the tax closure, country group, positions, links and defaults', async () => {
    const result = await loadUkTaxes(harness.prisma, { companyId: harness.companyId });
    expect(result.created).toEqual({
      taxGroups: 4,
      countryGroups: 1,
      tags: 8,
      accounts: 2,
      fiscalPositions: 3,
      fiscalPositionTaxes: 18,
      taxes: 17,
      repartitionLines: 76,
      filiation: 0,
      alternatives: 19,
      rateVersions: 17,
      identifiers: 27,
    });
    expect(result.existing).toEqual(EMPTY);
    // 2 deferred skips + 8 account defaults outside the closure + the
    // account.europe_vat country group (account base data, not loaded).
    expect(result.warnings).toHaveLength(11);
    expect(result.warnings).toContain(
      'company_default_skipped_no_field:deferred_expense_account_id:110300',
    );
    expect(result.warnings).toContain(
      'company_account_default_unresolved:receivableAccountId:110000',
    );
    expect(result.warnings).toContain(
      'fiscal_position_country_group_unresolved:account.europe_vat',
    );

    const companyAccount = await harness.prisma.companyAccount.findUniqueOrThrow({
      where: { companyId: harness.companyId },
    });
    expect(companyAccount.accountFiscalCountryId).toBe(harness.ukCountryId);
    expect(companyAccount.chartTemplate).toBe('uk');
    expect(companyAccount.angloSaxonAccounting).toBe(true);
    expect(companyAccount.bankAccountCodePrefix).toBe('1200');
    expect(companyAccount.cashAccountCodePrefix).toBe('1210');
    expect(companyAccount.transferAccountCodePrefix).toBe('1220');
    const saleTax = await harness.prisma.accountTax.findUniqueOrThrow({
      where: { id: companyAccount.accountSaleTaxId! },
    });
    expect(saleTax.typeTaxUse).toBe('sale');
    const purchaseTax = await harness.prisma.accountTax.findUniqueOrThrow({
      where: { id: companyAccount.accountPurchaseTaxId! },
    });
    expect(purchaseTax.typeTaxUse).toBe('purchase');

    const group = await harness.prisma.countryGroup.findUniqueOrThrow({
      where: { code: 'UKXI' },
      include: { countries: true },
    });
    expect(group.countries).toHaveLength(2);

    // The NI taxes and position stay inactive: the Odoo post-load hook is
    // not implemented.
    const inactiveTaxes = await harness.prisma.accountTax.count({
      where: { companyId: harness.companyId, active: false },
    });
    expect(inactiveTaxes).toBe(3);
    const inactivePositions = await harness.prisma.accountFiscalPosition.count({
      where: { companyId: harness.companyId, active: false },
    });
    expect(inactivePositions).toBe(1);

    const versions = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_rate_version v
       JOIN account_tax t ON t.id = v.tax_id WHERE t.company_id = $1`,
      [harness.companyId.toString()],
    );
    expect(versions.rows[0]!.n).toBe('17');
  });

  test('identical replay creates nothing and reuses every row', async () => {
    const replay = await loadUkTaxes(harness.prisma, { companyId: harness.companyId });
    expect(replay.created).toEqual(EMPTY);
    expect(replay.existing).toEqual({
      taxGroups: 4,
      countryGroups: 1,
      tags: 8,
      accounts: 2,
      fiscalPositions: 3,
      fiscalPositionTaxes: 18,
      taxes: 17,
      repartitionLines: 76,
      filiation: 0,
      alternatives: 19,
      rateVersions: 17,
      identifiers: 0,
    });
  });

  test('a Northern Ireland company activates the NI taxes and position, idempotently', async () => {
    await harness.pg.query(
      `UPDATE "Partner" SET country_id = $1
       WHERE id = (SELECT partner_id FROM "Company" WHERE id = $2)`,
      [harness.xiCountryId.toString(), harness.companyId.toString()],
    );
    const niLoad = await loadUkTaxes(harness.prisma, { companyId: harness.companyId });
    expect(niLoad.created).toEqual(EMPTY);
    const activeFlags = await Promise.all(
      ['ST4', 'PT8', 'PT7'].map(async (xmlid) => {
        const id = await identifierTarget(xmlid);
        const row = await harness.prisma.accountTax.findUniqueOrThrow({ where: { id } });
        return row.active;
      }),
    );
    expect(activeFlags).toEqual([true, true, true]);
    const niFpId = await identifierTarget('account_fiscal_position_ni_to_eu_b2b');
    const niFp = await harness.prisma.accountFiscalPosition.findUniqueOrThrow({
      where: { id: niFpId },
    });
    expect(niFp.active).toBe(true);
    const again = await loadUkTaxes(harness.prisma, { companyId: harness.companyId });
    expect(again.created).toEqual(EMPTY);
    expect(again.existing.taxes).toBe(17);
  });

  test('loaded NI fiscal position maps taxes like Odoo with pkg-tax', async () => {
    const niFpId = await identifierTarget('account_fiscal_position_ni_to_eu_b2b');
    const links = await harness.prisma.accountFiscalPositionTax.findMany({
      where: { accountFiscalPositionId: niFpId },
      include: {
        tax: {
          include: { alternativeDestinations: { select: { srcTaxId: true } } },
        },
      },
    });
    const taxMap = computeTaxMap(
      links.map((link) => ({
        id: Number(link.tax.id),
        originalTaxIds: link.tax.alternativeDestinations.map((a) => Number(a.srcTaxId)),
      })),
    );
    const fp = { id: Number(niFpId), taxMap };
    const source = Number(await identifierTarget('ST11'));
    const dest = Number(await identifierTarget('ST4'));
    expect(mapTax(fp, [{ id: source, fiscalPositionIds: [fp.id] }])).toEqual([dest]);
  });

  test('changed stored tax throws unsupported_reload_state and writes nothing', async () => {
    const saleId = await identifierTarget('ST11');
    await harness.pg.query(`UPDATE account_tax SET amount = 99 WHERE id = $1`, [saleId.toString()]);
    let caught: unknown;
    try {
      await loadUkTaxes(harness.prisma, { companyId: harness.companyId });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(UkLoadError);
    expect((caught as UkLoadError).code).toBe('unsupported_reload_state');
    const stillNinetyNine = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax WHERE amount = 99`,
    );
    expect(stillNinetyNine.rows[0]!.n).toBe('1');
    await harness.pg.query(`UPDATE account_tax SET amount = 20 WHERE id = $1`, [saleId.toString()]);
  });

  test('unknown company and fiscal-country mismatch fail closed', async () => {
    await expect(loadUkTaxes(harness.prisma, { companyId: 999999999n })).rejects.toMatchObject({
      code: 'company_not_found',
    });
    await expect(
      loadUkTaxes(harness.prisma, { companyId: harness.otherCountryCompanyId }),
    ).rejects.toMatchObject({ code: 'fiscal_country_mismatch' });
  });
});
