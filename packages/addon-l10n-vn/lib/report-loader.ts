import type { PrismaClient } from '@prisma/client';

import { unsupportedReload, VnLoadError } from './errors';
import { VN_TAX_REPORT } from './report';
import { upsertColumn, upsertExpression, upsertLine, upsertReport } from './report-rows';
import { resolveModuleXmlid } from './resolve';
import {
  emptyReportCounts,
  type Tx,
  type VnReportLoadResult,
  type VnReportLoadState,
} from './types';

/**
 * Loader for the VN Form 01/GTGT report structure (account_tax_report_data.xml).
 *
 * The report data is country-level, not company-level: account.report,
 * account.report.column, account.report.line and account.report.expression
 * have no company field, and Odoo loads the file once per database. Identity
 * is therefore the Odoo xmlid in its own module (l10n_vn.form_01_gtgt_report,
 * ...) rather than a company-namespaced chart-template xmlid.
 *
 * Only the rows named by the ticket are written. Odoo fields the XML does not
 * set keep their database NULL/default; computed Odoo defaults (active,
 * availability, figure types, ...) are not claimed. No report engine consumes
 * these rows yet.
 */
export type { VnReportLoadCounts, VnReportLoadResult } from './types';

const TX_OPTIONS = { isolationLevel: 'ReadCommitted', timeout: 30_000 } as const;

export async function loadVnTaxReport(prisma: PrismaClient): Promise<VnReportLoadResult> {
  return prisma.$transaction(async (tx) => loadInTx(tx), TX_OPTIONS);
}

function splitXmlid(xmlid: string): { module: string; name: string } {
  const [module, ...rest] = xmlid.split('.');
  return { module: module ?? '', name: rest.join('.') };
}

async function loadInTx(tx: Tx): Promise<VnReportLoadResult> {
  const warnings: string[] = [];
  const state: VnReportLoadState = { created: emptyReportCounts(), existing: emptyReportCounts() };

  const vnCountry = await tx.country.findUnique({
    where: { code: 'VN' },
    select: { id: true },
  });
  if (!vnCountry) {
    throw new VnLoadError('missing_country', 'country VN (base.vn) was not found');
  }

  // root_report_id ref account.generic_tax_report: a missing many2one is a
  // nested deref miss (warn and drop the field, chart_template.py:628-640).
  const rootRef = splitXmlid(VN_TAX_REPORT.rootReportRef);
  const root = await resolveModuleXmlid(tx, {
    module: rootRef.module,
    name: rootRef.name,
    expectedModel: 'account.report',
    fetchTarget: (id) => tx.accountReport.findUnique({ where: { id } }),
  });
  let rootReportId: bigint | null = null;
  if (root.kind === 'existing') {
    rootReportId = root.id;
  } else {
    warnings.push(`report_root_unresolved:${VN_TAX_REPORT.rootReportRef}`);
  }

  const reportId = await upsertReport(tx, vnCountry.id, rootReportId, state);
  await VN_TAX_REPORT.columns.reduce(async (prior, column) => {
    await prior;
    await upsertColumn(tx, reportId, column, state);
  }, Promise.resolve());
  const lineIds = new Map<string, bigint>();
  await VN_TAX_REPORT.lines.reduce(async (prior, line) => {
    await prior;
    let parentId: bigint | null = null;
    if (line.parentXmlid !== null) {
      parentId = lineIds.get(line.parentXmlid) ?? null;
      if (parentId === null) {
        throw unsupportedReload(`report line ${line.xmlid} has unknown parent ${line.parentXmlid}`);
      }
    }
    const lineId = await upsertLine(tx, reportId, parentId, line, state);
    lineIds.set(line.xmlid, lineId);
    await line.expressions.reduce(async (expressionPrior, expression) => {
      await expressionPrior;
      await upsertExpression(tx, lineId, expression, state);
    }, Promise.resolve());
  }, Promise.resolve());
  return { created: state.created, existing: state.existing, warnings };
}
