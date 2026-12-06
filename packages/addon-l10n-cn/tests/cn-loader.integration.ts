import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { loadCnTaxes, CnLoadError } from '@odoo/addon-l10n-cn';
import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

import { createCnLoaderHarness, type CnLoaderHarness } from './harness';

let harness: CnLoaderHarness;

beforeAll(async () => {
  harness = await createCnLoaderHarness();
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

describe('CN loader on disposable PostgreSQL', () => {
  test('fresh load creates the full tax closure, positions, links and defaults', async () => {
    const result = await loadCnTaxes(harness.prisma, { companyId: harness.companyId });
    expect(result.created).toEqual({
      taxGroups: 7,
      tags: 77,
      accounts: 6,
      fiscalPositions: 4,
      fiscalPositionTaxes: 59,
      taxes: 62,
      // 242 template lines + 4 Odoo default lines for each of the 3 group taxes.
      repartitionLines: 254,
      filiation: 6,
      alternatives: 48,
      rateVersions: 62,
      identifiers: 79,
    });
    expect(result.existing).toEqual(EMPTY);
    // 2 deferred skips + 5 account defaults outside the closure + the
    // output VAT offset account and journal.
    expect(result.warnings).toHaveLength(9);
    expect(result.warnings).toContain(
      'company_default_skipped_no_field:deferred_expense_account_id:1801',
    );
    expect(result.warnings).toContain(
      'company_account_default_unresolved:receivableAccountId:l10n_cn_common_account_1122',
    );
    expect(result.warnings).toContain(
      'company_sidecar_default_unresolved:l10n_cn_output_vat_offset_account_id:l10n_cn_common_account_22210103',
    );

    const companyAccount = await harness.prisma.companyAccount.findUniqueOrThrow({
      where: { companyId: harness.companyId },
    });
    expect(companyAccount.accountFiscalCountryId).toBe(harness.cnCountryId);
    expect(companyAccount.bankAccountCodePrefix).toBe('1002.01');
    expect(companyAccount.cashAccountCodePrefix).toBe('1001');
    // chart_template and the default taxes belong to the visible `cn`
    // template, not cn_common, and are not written by this loader.
    expect(companyAccount.chartTemplate).toBeNull();
    expect(companyAccount.accountSaleTaxId).toBeNull();

    const tagCount = await harness.prisma.accountAccountTag.count({
      where: { applicability: 'taxes', countryId: harness.cnCountryId },
    });
    expect(tagCount).toBe(77);

    const versions = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_rate_version v
       JOIN account_tax t ON t.id = v.tax_id WHERE t.company_id = $1`,
      [harness.companyId.toString()],
    );
    expect(versions.rows[0]!.n).toBe('62');
    const unbounded = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_rate_version
       WHERE effective_from IS NULL AND effective_to IS NULL`,
    );
    expect(unbounded.rows[0]!.n).toBe('62');

    const negativeFactor = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax_repartition_line
       WHERE factor_percent = -100`,
    );
    expect(negativeFactor.rows[0]!.n).toBe('6');

    // The withholding lines keep their explicit False; ordinary tax lines
    // with a liability account get the computed True.
    const saleId = await identifierTarget('l10n_cn_tax_sales_13_G_S');
    const saleLines = await harness.prisma.accountTaxRepartitionLine.findMany({
      where: { taxId: saleId },
      orderBy: [{ id: 'asc' }],
      select: { repartitionType: true, useInTaxClosing: true },
    });
    expect(saleLines.map((l) => l.repartitionType)).toEqual(['base', 'tax', 'base', 'tax']);
    expect(saleLines.map((l) => l.useInTaxClosing)).toEqual([false, true, false, true]);

    const overseas = await harness.prisma.externalIdentifier.findUniqueOrThrow({
      where: {
        module_name: {
          module: 'account',
          name: `${harness.companyId.toString()}_l10n_cn_fp_oversea`,
        },
      },
    });
    const overseasRow = await harness.prisma.accountFiscalPosition.findUniqueOrThrow({
      where: { id: overseas.recordId! },
    });
    expect(overseasRow.countryId).toBeNull();
  });

  test('identical replay creates nothing and reuses every row', async () => {
    const replay = await loadCnTaxes(harness.prisma, { companyId: harness.companyId });
    expect(replay.created).toEqual(EMPTY);
    expect(replay.existing).toEqual({
      taxGroups: 7,
      tags: 77,
      accounts: 6,
      fiscalPositions: 4,
      fiscalPositionTaxes: 59,
      taxes: 62,
      repartitionLines: 254,
      filiation: 6,
      alternatives: 48,
      rateVersions: 62,
      identifiers: 0,
    });
  });

  test('loaded fiscal positions map taxes like Odoo with pkg-tax', async () => {
    const specialFpId = await identifierTarget('l10n_cn_fp_special');
    const links = await harness.prisma.accountFiscalPositionTax.findMany({
      where: { accountFiscalPositionId: specialFpId },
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
    const fp = { id: Number(specialFpId), taxMap };
    const source = Number(await identifierTarget('l10n_cn_tax_sales_13_G_O'));
    const dest = Number(await identifierTarget('l10n_cn_tax_sales_13_G_S'));
    expect(mapTax(fp, [{ id: source, fiscalPositionIds: [fp.id] }])).toEqual([dest]);
  });

  test('changed stored tax throws unsupported_reload_state and writes nothing', async () => {
    const saleId = await identifierTarget('l10n_cn_tax_sales_13_G_S');
    await harness.pg.query(`UPDATE account_tax SET amount = 99 WHERE id = $1`, [saleId.toString()]);
    let caught: unknown;
    try {
      await loadCnTaxes(harness.prisma, { companyId: harness.companyId });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CnLoadError);
    expect((caught as CnLoadError).code).toBe('unsupported_reload_state');
    const stillNinetyNine = await harness.pg.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM account_tax WHERE amount = 99`,
    );
    expect(stillNinetyNine.rows[0]!.n).toBe('1');
    await harness.pg.query(`UPDATE account_tax SET amount = 13 WHERE id = $1`, [saleId.toString()]);
  });

  test('unknown company and fiscal-country mismatch fail closed', async () => {
    await expect(loadCnTaxes(harness.prisma, { companyId: 999999999n })).rejects.toMatchObject({
      code: 'company_not_found',
    });
    await expect(
      loadCnTaxes(harness.prisma, { companyId: harness.otherCountryCompanyId }),
    ).rejects.toMatchObject({ code: 'fiscal_country_mismatch' });
  });
});
