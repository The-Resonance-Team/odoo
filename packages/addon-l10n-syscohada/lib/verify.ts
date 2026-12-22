import { padAccountCode } from './accounts';
import type { AccountDefinition, AccountGroupDefinition } from './bundle';

/** A chart-data invariant violation found by verifyChartData. */
export type ChartDataIssueCode =
  | 'duplicate_account_xmlid'
  | 'duplicate_account_code'
  | 'duplicate_padded_account_code'
  | 'missing_account_name'
  | 'missing_account_type'
  | 'duplicate_group_xmlid'
  | 'empty_group_prefix';

export interface ChartDataIssue {
  readonly code: ChartDataIssueCode;
  readonly detail: string;
}

export interface ChartDataInput {
  readonly accounts: readonly AccountDefinition[];
  readonly accountGroups?: readonly AccountGroupDefinition[];
  /** Template code_digits; 6 for both OHADA templates. */
  readonly codeDigits: number;
}

/**
 * Checks the invariants the Odoo chart loader relies on: xmlids identify one
 * row each, raw and code_digits-padded codes are unique (padding collisions
 * would make two accounts share one code, chart_template.py:462), every row
 * has a name and an account type, and account groups have unique xmlids with a
 * prefix. Returns every issue instead of throwing.
 */
export function verifyChartData(input: ChartDataInput): readonly ChartDataIssue[] {
  const issues: ChartDataIssue[] = [];
  const xmlids = new Set<string>();
  const codes = new Set<string>();
  const paddedCodes = new Map<string, string>();
  for (const row of input.accounts) {
    if (xmlids.has(row.xmlid)) {
      issues.push({ code: 'duplicate_account_xmlid', detail: row.xmlid });
    }
    xmlids.add(row.xmlid);
    if (codes.has(row.code)) {
      issues.push({ code: 'duplicate_account_code', detail: row.code });
    }
    codes.add(row.code);
    const padded = padAccountCode(row.code, input.codeDigits);
    const previous = paddedCodes.get(padded);
    if (previous !== undefined) {
      issues.push({
        code: 'duplicate_padded_account_code',
        detail: `${padded}: ${previous}, ${row.xmlid}`,
      });
    } else {
      paddedCodes.set(padded, row.xmlid);
    }
    if (!row.name.en_US) {
      issues.push({ code: 'missing_account_name', detail: row.xmlid });
    }
    if (!row.accountType) {
      issues.push({ code: 'missing_account_type', detail: row.xmlid });
    }
  }
  const groupXmlids = new Set<string>();
  for (const group of input.accountGroups ?? []) {
    if (groupXmlids.has(group.xmlid)) {
      issues.push({ code: 'duplicate_group_xmlid', detail: group.xmlid });
    }
    groupXmlids.add(group.xmlid);
    if (!group.codePrefixStart) {
      issues.push({ code: 'empty_group_prefix', detail: group.xmlid });
    }
  }
  return issues;
}
