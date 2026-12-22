import { reportReferences } from './report-references';
import type { SnRawReportLine, SnReportEngine, SnReportExpression } from './report-types';
import type { TranslatedText } from './text';

/**
 * Shared builders of the flattened `account.report.line` tree of
 * l10n_sn/data/account_tax_report_data.xml (336 lines). Each entry keeps its
 * XML field values verbatim; sequence, hierarchy level and foldability are
 * derived in report.ts.
 *
 * The XML root has no auto_sequence attribute, so Odoo's XML loader assigns no
 * sequence (odoo/tools/convert.py:628, :661-666) and document order only fixes
 * parent before child.
 */

export const text = (en_US: string, fr_FR: string): TranslatedText => ({ en_US, fr_FR });

/**
 * One expression with the Odoo defaults the XML leaves unset:
 * `date_scope` is strict_range (account_report.py:694-704) and
 * `carryover_target` is empty (account_report.py:713). References are
 * derived from the verbatim formula.
 */
export const expr = (
  xmlid: string,
  label: string,
  engine: SnReportEngine,
  formula: string,
  extra: {
    readonly subformula?: string;
    readonly dateScope?: string;
    readonly carryoverTarget?: string;
  } = {},
): SnReportExpression => ({
  xmlid,
  label,
  engine,
  formula,
  subformula: extra.subformula ?? null,
  dateScope: extra.dateScope ?? 'strict_range',
  carryoverTarget: extra.carryoverTarget ?? null,
  references: reportReferences(engine, formula),
});

export const line = (
  xmlid: string,
  code: string,
  name: TranslatedText,
  parentXmlid: string | null,
  expressions: readonly SnReportExpression[],
): SnRawReportLine => ({ xmlid, code, name, parentXmlid, expressions });
