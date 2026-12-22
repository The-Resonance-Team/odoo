import { SN_DEDUCTIBLE_REPORT_LINES } from './report-lines-deductible';
import { SN_OPERATIONS_REPORT_LINES } from './report-lines-operations';
import type { SnRawReportLine } from './report-types';

/**
 * The `account.report.line` tree of l10n_sn/data/account_tax_report_data.xml
 * (336 lines), flattened in document order: the operations half followed by
 * the deductible half. Sequence, hierarchy level and foldability are derived
 * in report.ts.
 */
export const SN_RAW_REPORT_LINES: readonly SnRawReportLine[] = [
  ...SN_OPERATIONS_REPORT_LINES,
  ...SN_DEDUCTIBLE_REPORT_LINES,
];
