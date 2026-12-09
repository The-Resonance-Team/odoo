import { unsupportedReload } from './errors';
import {
  VN_TAX_REPORT,
  type VnReportColumn,
  type VnReportExpression,
  type VnReportLine,
} from './report';
import { createModuleIdentifier, jsonText, resolveModuleXmlid, textEqual } from './resolve';
import type { Tx, VnReportLoadState } from './types';

const XMLID_MODULE = 'l10n_vn';

export async function upsertReport(
  tx: Tx,
  vnCountryId: bigint,
  rootReportId: bigint | null,
  state: VnReportLoadState,
): Promise<bigint> {
  const resolved = await resolveModuleXmlid(tx, {
    module: XMLID_MODULE,
    name: VN_TAX_REPORT.xmlid,
    expectedModel: 'account.report',
    fetchTarget: (id) => tx.accountReport.findUnique({ where: { id } }),
  });
  if (resolved.kind === 'existing') {
    const row = await tx.accountReport.findUniqueOrThrow({ where: { id: resolved.id } });
    const equal =
      textEqual(row.name, VN_TAX_REPORT.name) &&
      row.countryId === vnCountryId &&
      row.rootReportId === rootReportId &&
      row.sequence === VN_TAX_REPORT.sequence &&
      row.searchBar === VN_TAX_REPORT.searchBar &&
      row.loadMoreLimit === VN_TAX_REPORT.loadMoreLimit &&
      row.defaultOpeningDateFilter === VN_TAX_REPORT.defaultOpeningDateFilter &&
      row.filterDateRange === VN_TAX_REPORT.filterDateRange &&
      row.filterUnfoldAll === VN_TAX_REPORT.filterUnfoldAll &&
      row.filterGrowthComparison === VN_TAX_REPORT.filterGrowthComparison &&
      row.filterPeriodComparison === VN_TAX_REPORT.filterPeriodComparison &&
      row.filterJournals === VN_TAX_REPORT.filterJournals &&
      row.filterPartner === VN_TAX_REPORT.filterPartner &&
      row.filterShowDraft === VN_TAX_REPORT.filterShowDraft &&
      row.filterUnreconciled === VN_TAX_REPORT.filterUnreconciled &&
      row.filterMultiCompany === VN_TAX_REPORT.filterMultiCompany;
    if (!equal) {
      throw unsupportedReload(`report ${VN_TAX_REPORT.xmlid} stored values differ from bundle`);
    }
    state.existing.reports += 1;
    return row.id;
  }
  const row = await tx.accountReport.create({
    data: {
      name: jsonText(VN_TAX_REPORT.name),
      countryId: vnCountryId,
      rootReportId,
      sequence: VN_TAX_REPORT.sequence,
      searchBar: VN_TAX_REPORT.searchBar,
      loadMoreLimit: VN_TAX_REPORT.loadMoreLimit,
      defaultOpeningDateFilter: VN_TAX_REPORT.defaultOpeningDateFilter,
      filterDateRange: VN_TAX_REPORT.filterDateRange,
      filterUnfoldAll: VN_TAX_REPORT.filterUnfoldAll,
      filterGrowthComparison: VN_TAX_REPORT.filterGrowthComparison,
      filterPeriodComparison: VN_TAX_REPORT.filterPeriodComparison,
      filterJournals: VN_TAX_REPORT.filterJournals,
      filterPartner: VN_TAX_REPORT.filterPartner,
      filterShowDraft: VN_TAX_REPORT.filterShowDraft,
      filterUnreconciled: VN_TAX_REPORT.filterUnreconciled,
      filterMultiCompany: VN_TAX_REPORT.filterMultiCompany,
    },
    select: { id: true },
  });
  await createModuleIdentifier(
    tx,
    state.created,
    XMLID_MODULE,
    VN_TAX_REPORT.xmlid,
    'account.report',
    row.id,
  );
  state.created.reports += 1;
  return row.id;
}

export async function upsertColumn(
  tx: Tx,
  reportId: bigint,
  column: VnReportColumn,
  state: VnReportLoadState,
): Promise<void> {
  const resolved = await resolveModuleXmlid(tx, {
    module: XMLID_MODULE,
    name: column.xmlid,
    expectedModel: 'account.report.column',
    fetchTarget: (id) => tx.accountReportColumn.findUnique({ where: { id } }),
  });
  if (resolved.kind === 'existing') {
    const row = await tx.accountReportColumn.findUniqueOrThrow({ where: { id: resolved.id } });
    const equal =
      textEqual(row.name, column.name) &&
      row.expressionLabel === column.expressionLabel &&
      row.figureType === column.figureType &&
      row.sequence === column.sequence &&
      row.reportId === reportId;
    if (!equal) {
      throw unsupportedReload(`report column ${column.xmlid} stored values differ from bundle`);
    }
    state.existing.columns += 1;
    return;
  }
  const row = await tx.accountReportColumn.create({
    data: {
      reportId,
      name: jsonText(column.name),
      expressionLabel: column.expressionLabel,
      figureType: column.figureType,
      sequence: column.sequence,
    },
    select: { id: true },
  });
  await createModuleIdentifier(
    tx,
    state.created,
    XMLID_MODULE,
    column.xmlid,
    'account.report.column',
    row.id,
  );
  state.created.columns += 1;
}

export async function upsertLine(
  tx: Tx,
  reportId: bigint,
  parentId: bigint | null,
  line: VnReportLine,
  state: VnReportLoadState,
): Promise<bigint> {
  const resolved = await resolveModuleXmlid(tx, {
    module: XMLID_MODULE,
    name: line.xmlid,
    expectedModel: 'account.report.line',
    fetchTarget: (id) => tx.accountReportLine.findUnique({ where: { id } }),
  });
  if (resolved.kind === 'existing') {
    const row = await tx.accountReportLine.findUniqueOrThrow({ where: { id: resolved.id } });
    const equal =
      textEqual(row.name, line.name) &&
      row.code === line.code &&
      row.hierarchyLevel === line.hierarchyLevel &&
      row.parentId === parentId &&
      row.sequence === line.sequence &&
      row.foldability === line.foldability &&
      row.reportId === reportId;
    if (!equal) {
      throw unsupportedReload(`report line ${line.xmlid} stored values differ from bundle`);
    }
    state.existing.lines += 1;
    return row.id;
  }
  const row = await tx.accountReportLine.create({
    data: {
      reportId,
      parentId,
      name: jsonText(line.name),
      code: line.code,
      hierarchyLevel: line.hierarchyLevel,
      sequence: line.sequence,
      foldability: line.foldability,
    },
    select: { id: true },
  });
  await createModuleIdentifier(
    tx,
    state.created,
    XMLID_MODULE,
    line.xmlid,
    'account.report.line',
    row.id,
  );
  state.created.lines += 1;
  return row.id;
}

export async function upsertExpression(
  tx: Tx,
  reportLineId: bigint,
  expression: VnReportExpression,
  state: VnReportLoadState,
): Promise<void> {
  const resolved = await resolveModuleXmlid(tx, {
    module: XMLID_MODULE,
    name: expression.xmlid,
    expectedModel: 'account.report.expression',
    fetchTarget: (id) => tx.accountReportExpression.findUnique({ where: { id } }),
  });
  if (resolved.kind === 'existing') {
    const row = await tx.accountReportExpression.findUniqueOrThrow({ where: { id: resolved.id } });
    const equal =
      row.label === expression.label &&
      row.engine === expression.engine &&
      row.formula === expression.formula &&
      row.subformula === expression.subformula &&
      row.dateScope === expression.dateScope &&
      row.carryoverTarget === expression.carryoverTarget &&
      row.reportLineId === reportLineId;
    if (!equal) {
      throw unsupportedReload(
        `report expression ${expression.xmlid} stored values differ from bundle`,
      );
    }
    state.existing.expressions += 1;
    return;
  }
  const row = await tx.accountReportExpression.create({
    data: {
      reportLineId,
      label: expression.label,
      engine: expression.engine,
      formula: expression.formula,
      subformula: expression.subformula,
      dateScope: expression.dateScope,
      carryoverTarget: expression.carryoverTarget,
    },
    select: { id: true },
  });
  await createModuleIdentifier(
    tx,
    state.created,
    XMLID_MODULE,
    expression.xmlid,
    'account.report.expression',
    row.id,
  );
  state.created.expressions += 1;
}
