import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { loadVnTaxReport, VnLoadError, VN_TAX_REPORT } from '@odoo/addon-l10n-vn';

import { createVnLoaderHarness, type VnLoaderHarness } from './harness';

let harness: VnLoaderHarness;

beforeAll(async () => {
  harness = await createVnLoaderHarness();
}, 300_000);

afterAll(async () => {
  await harness?.cleanup();
}, 60_000);

const zeros = { reports: 0, columns: 0, lines: 0, expressions: 0, identifiers: 0 };

describe('VN tax report loader on disposable PostgreSQL', () => {
  test('fresh load writes the report, 4 columns, 27 lines and 82 expressions', async () => {
    const result = await loadVnTaxReport(harness.prisma);
    expect(result.created).toEqual({
      reports: 1,
      columns: 4,
      lines: 27,
      expressions: 82,
      identifiers: 114,
    });
    expect(result.existing).toEqual(zeros);
    // account.generic_tax_report is not loaded here: the many2one is dropped.
    expect(result.warnings).toEqual(['report_root_unresolved:account.generic_tax_report']);

    const identifier = await harness.prisma.externalIdentifier.findUniqueOrThrow({
      where: { module_name: { module: 'l10n_vn', name: VN_TAX_REPORT.xmlid } },
    });
    expect(identifier.modelName).toBe('account.report');
    const reportId = identifier.recordId!;
    const report = await harness.prisma.accountReport.findUniqueOrThrow({
      where: { id: reportId },
    });
    expect(report.name).toEqual({
      en_US: 'Form 01/GTGT',
      vi_VN: 'Tờ khai thuế GTGT khấu trừ 01/GTGT',
    });
    expect(report.countryId).toBe(harness.vnCountryId);
    expect(report.rootReportId).toBeNull();
    expect(report.sequence).toBe(10);
    expect(report.loadMoreLimit).toBe(80);
    expect(report.defaultOpeningDateFilter).toBe('this_month');
    expect(report.filterMultiCompany).toBe('selector');

    expect(await harness.prisma.accountReportColumn.count({ where: { reportId } })).toBe(4);
    expect(await harness.prisma.accountReportLine.count({ where: { reportId } })).toBe(27);
    expect(
      await harness.prisma.accountReportExpression.count({
        where: { reportLine: { reportId } },
      }),
    ).toBe(82);

    const line2324 = await harness.prisma.accountReportLine.findUniqueOrThrow({
      where: { reportId_code: { reportId, code: '2324' } },
    });
    const parent = await harness.prisma.accountReportLine.findUniqueOrThrow({
      where: { id: line2324.parentId! },
    });
    expect(parent.code).toBe('C_I');
    expect(line2324.hierarchyLevel).toBe(3);

    const carryoverIdentifier = await harness.prisma.externalIdentifier.findUniqueOrThrow({
      where: {
        module_name: { module: 'l10n_vn', name: 'form_01_gtgt_report_C_VI_4-2_carryover_balance' },
      },
    });
    const carryover = await harness.prisma.accountReportExpression.findUniqueOrThrow({
      where: { id: carryoverIdentifier.recordId! },
    });
    expect(carryover.formula).toBe('43.balance');
    expect(carryover.carryoverTarget).toBe('22._applied_carryover_balance');

    const appliedIdentifier = await harness.prisma.externalIdentifier.findUniqueOrThrow({
      where: {
        module_name: { module: 'l10n_vn', name: 'form_01_gtgt_report_B_applied_carryover' },
      },
    });
    const applied = await harness.prisma.accountReportExpression.findUniqueOrThrow({
      where: { id: appliedIdentifier.recordId! },
    });
    expect(applied.engine).toBe('external');
    expect(applied.dateScope).toBe('previous_return_period');

    expect(await harness.prisma.externalIdentifier.count({ where: { module: 'l10n_vn' } })).toBe(
      114,
    );
  });

  test('identical replay creates nothing and reuses every row', async () => {
    const replay = await loadVnTaxReport(harness.prisma);
    expect(replay.created).toEqual(zeros);
    expect(replay.existing).toEqual({
      reports: 1,
      columns: 4,
      lines: 27,
      expressions: 82,
      identifiers: 0,
    });
    expect(await harness.prisma.accountReport.count()).toBe(1);
    expect(await harness.prisma.accountReportColumn.count()).toBe(4);
    expect(await harness.prisma.accountReportLine.count()).toBe(27);
    expect(await harness.prisma.accountReportExpression.count()).toBe(82);
  });

  test('changed stored report throws unsupported_reload_state and writes nothing', async () => {
    await harness.pg.query('UPDATE "AccountReport" SET load_more_limit = 999');
    let caught: unknown;
    try {
      await loadVnTaxReport(harness.prisma);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(VnLoadError);
    expect((caught as VnLoadError).code).toBe('unsupported_reload_state');
    expect(await harness.prisma.accountReport.count()).toBe(1);
    expect((await harness.prisma.accountReport.findFirstOrThrow()).loadMoreLimit).toBe(999);
  });
});
