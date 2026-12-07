// Pure aggregation of journal items into profit-and-loss and balance-sheet
// report totals (Wave 2 report slice).
// Sources: odoo-old/addons/account/models/account_report.py
//   account.report (:46), account.report.line (:405)
//          odoo-old/addons/account/models/account_account.py
//   account_type (:66-90), internal_group (:99-112),
//   _compute_include_initial_balance (:707-709), _get_internal_group (:716-717),
//   _compute_internal_group (:720-722)
//          odoo-old/addons/account/models/account_move_line.py
//   date (:78-82), debit/credit/balance (:126-141),
//   _compute_balance (:841-857), _compute_debit_credit (:860-869),
//   _sanitize_vals (:2088-2100)
//
// Only the read aggregation is ported. The report engine and its expressions
// live in the enterprise account_reports module, which is not in the pinned
// checkout; the caller supplies journal items already filtered by company and
// state, and the grouping here is by account type and account.
//
// Amounts are company-currency numbers, summed as JS doubles (Odoo sums SQL
// numerics and works with floats); no rounding is applied, as Odoo rounds at
// render time.

import { addDays, type CalendarDate, compareCalendarDates, daysBetween } from './calendar-date';
import type { AccountType } from './types';

import type { OpaqueId } from '@odoo/pkg-tax';

/** The two financial statements of this slice. */
export type AccountReportKind = 'profit_and_loss' | 'balance_sheet';

/**
 * The report each account type belongs to, in the `account_type` selection
 * order (account_account.py:66-90). `_get_internal_group` (`:716-717`) keeps
 * the prefix before the first underscore: income and expense are the
 * profit-and-loss groups, asset, liability and equity the balance-sheet
 * groups, and off the off-balance memo group. Off-balance accounts are in
 * neither report; the balance-sheet report definitions are enterprise data,
 * so their treatment is unknown (see docs/diff/account-reports.md).
 */
const REPORT_BY_ACCOUNT_TYPE: Readonly<Record<AccountType, AccountReportKind | null>> = {
  asset_receivable: 'balance_sheet',
  asset_cash: 'balance_sheet',
  asset_current: 'balance_sheet',
  asset_non_current: 'balance_sheet',
  asset_prepayments: 'balance_sheet',
  asset_fixed: 'balance_sheet',
  liability_payable: 'balance_sheet',
  liability_credit_card: 'balance_sheet',
  liability_current: 'balance_sheet',
  liability_non_current: 'balance_sheet',
  equity: 'balance_sheet',
  equity_unaffected: 'balance_sheet',
  equity_retained: 'balance_sheet',
  income: 'profit_and_loss',
  income_other: 'profit_and_loss',
  expense: 'profit_and_loss',
  expense_other: 'profit_and_loss',
  expense_depreciation: 'profit_and_loss',
  expense_direct_cost: 'profit_and_loss',
  off_balance: null,
};

/** The account-type selection order, used to order the report sections. */
const ACCOUNT_TYPE_ORDER = Object.keys(REPORT_BY_ACCOUNT_TYPE) as readonly AccountType[];

/** One journal item as a report reads it; amounts are in company currency. */
export interface AccountReportMoveLine {
  readonly accountId: OpaqueId;
  readonly accountType: AccountType;
  /** `account.move.line.date` (the move date), 'YYYY-MM-DD'. */
  readonly date: CalendarDate;
  readonly debit: number;
  readonly credit: number;
}

/**
 * An inclusive date range, like an Odoo report domain: `date >= dateFrom` and
 * `date <= dateTo`.
 */
export interface AccountReportPeriod {
  readonly dateFrom: CalendarDate;
  readonly dateTo: CalendarDate;
}

export interface AccountReportAmounts {
  readonly debit: number;
  readonly credit: number;
  /** `debit - credit`, the sign convention of account.move.line.balance. */
  readonly balance: number;
}

/** A report line: one account's folded amounts inside an account-type section. */
export interface AccountReportLine extends AccountReportAmounts {
  readonly accountType: AccountType;
  readonly accountId: OpaqueId;
}

/** An account-type section, like an account.report.line grouping its accounts. */
export interface AccountReportSection {
  readonly accountType: AccountType;
  readonly lines: readonly AccountReportLine[];
  readonly totals: AccountReportAmounts;
}

/** One period's totals; a comparison returns this shape for each period. */
export interface AccountReportPeriodResult {
  readonly period: AccountReportPeriod;
  readonly sections: readonly AccountReportSection[];
  readonly totals: AccountReportAmounts;
}

export interface AccountReportInput {
  readonly kind: AccountReportKind;
  readonly lines: readonly AccountReportMoveLine[];
  readonly period: AccountReportPeriod;
  /**
   * Compare with the previous period: the same number of days, ending the day
   * before `period.dateFrom`. Odoo's other comparison options are out of scope.
   */
  readonly comparePreviousPeriod?: boolean;
}

export interface AccountReportResult {
  readonly kind: AccountReportKind;
  readonly current: AccountReportPeriodResult;
  readonly previous: AccountReportPeriodResult | null;
}

interface MutableAmounts {
  debit: number;
  credit: number;
}

function periodLength(period: AccountReportPeriod): number {
  const days = daysBetween(period.dateFrom, period.dateTo);
  if (days < 0) {
    throw new Error(
      `invalid report period ${period.dateFrom}..${period.dateTo}: dateFrom is after dateTo`,
    );
  }
  return days + 1;
}

function previousPeriod(period: AccountReportPeriod, length: number): AccountReportPeriod {
  return {
    dateFrom: addDays(period.dateFrom, -length),
    dateTo: addDays(period.dateFrom, -1),
  };
}

function collectAmounts(
  lines: readonly AccountReportMoveLine[],
  kind: AccountReportKind,
  period: AccountReportPeriod,
): Map<AccountType, Map<OpaqueId, MutableAmounts>> {
  const groups = new Map<AccountType, Map<OpaqueId, MutableAmounts>>();
  for (const line of lines) {
    if (REPORT_BY_ACCOUNT_TYPE[line.accountType] !== kind) continue;
    if (
      compareCalendarDates(line.date, period.dateFrom) < 0 ||
      compareCalendarDates(line.date, period.dateTo) > 0
    ) {
      continue;
    }
    let accounts = groups.get(line.accountType);
    if (!accounts) {
      accounts = new Map();
      groups.set(line.accountType, accounts);
    }
    const amounts = accounts.get(line.accountId);
    if (amounts) {
      amounts.debit += line.debit;
      amounts.credit += line.credit;
    } else {
      accounts.set(line.accountId, { debit: line.debit, credit: line.credit });
    }
  }
  return groups;
}

/**
 * Account ids are OpaqueId (number | string). Odoo orders report sublines by
 * account code, which a journal item does not carry here, so the rewrite
 * orders numeric ids numerically and string ids lexicographically.
 */
function compareAccountIds(left: OpaqueId, right: OpaqueId): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  const leftText = String(left);
  const rightText = String(right);
  return leftText < rightText ? -1 : leftText > rightText ? 1 : 0;
}

function collectAccountIds(
  ...groups: readonly (ReadonlyMap<AccountType, ReadonlyMap<OpaqueId, MutableAmounts>> | null)[]
): Map<AccountType, Set<OpaqueId>> {
  const accountIds = new Map<AccountType, Set<OpaqueId>>();
  for (const group of groups) {
    if (!group) continue;
    for (const [accountType, accounts] of group) {
      let ids = accountIds.get(accountType);
      if (!ids) {
        ids = new Set();
        accountIds.set(accountType, ids);
      }
      for (const accountId of accounts.keys()) ids.add(accountId);
    }
  }
  return accountIds;
}

function buildPeriodResult(
  period: AccountReportPeriod,
  accountIds: ReadonlyMap<AccountType, ReadonlySet<OpaqueId>>,
  groups: ReadonlyMap<AccountType, ReadonlyMap<OpaqueId, MutableAmounts>>,
): AccountReportPeriodResult {
  const sections: AccountReportSection[] = [];
  let debit = 0;
  let credit = 0;
  for (const accountType of ACCOUNT_TYPE_ORDER) {
    const ids = accountIds.get(accountType);
    if (!ids || ids.size === 0) continue;
    const accounts = groups.get(accountType);
    const lines = [...ids].sort(compareAccountIds).map((accountId): AccountReportLine => {
      const amounts = accounts?.get(accountId) ?? { debit: 0, credit: 0 };
      return {
        accountType,
        accountId,
        debit: amounts.debit,
        credit: amounts.credit,
        balance: amounts.debit - amounts.credit,
      };
    });
    const sectionDebit = lines.reduce((sum, line) => sum + line.debit, 0);
    const sectionCredit = lines.reduce((sum, line) => sum + line.credit, 0);
    sections.push({
      accountType,
      lines,
      totals: { debit: sectionDebit, credit: sectionCredit, balance: sectionDebit - sectionCredit },
    });
    debit += sectionDebit;
    credit += sectionCredit;
  }
  return { period, sections, totals: { debit, credit, balance: debit - credit } };
}

/**
 * Fold journal items into the report lines of a profit-and-loss or
 * balance-sheet report, for one period or for that period and the previous
 * one. Only account types of the requested statement are kept, out-of-range
 * dates are dropped, and lines of the same account type and account are
 * summed. With `comparePreviousPeriod`, both periods show the union of the
 * grouped accounts, zero-filled where a period has no line, so the two
 * columns have the same rows.
 */
export function computeAccountReport(input: AccountReportInput): AccountReportResult {
  const length = periodLength(input.period);
  const previous = input.comparePreviousPeriod
    ? (() => {
        const period = previousPeriod(input.period, length);
        return { period, groups: collectAmounts(input.lines, input.kind, period) };
      })()
    : null;
  const currentGroups = collectAmounts(input.lines, input.kind, input.period);
  const accountIds = collectAccountIds(currentGroups, previous?.groups ?? null);
  return {
    kind: input.kind,
    current: buildPeriodResult(input.period, accountIds, currentGroups),
    previous: previous ? buildPeriodResult(previous.period, accountIds, previous.groups) : null,
  };
}
