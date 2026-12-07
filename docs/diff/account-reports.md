# Account report aggregation

## Scope

Odoo 20 financial reports are `account.report`, `account.report.line` and
`account.report.expression`: a report holds lines, each line holds expressions
that engines evaluate over journal items, and columns aggregate the results.
This slice adds only the pure read aggregation behind the profit-and-loss and
balance-sheet views: journal items are grouped by account type and account and
folded into report lines with debit, credit and balance, for an inclusive date
range, optionally with one previous-period comparison. The dynamic engine,
expressions and engines, comparison options beyond one previous period, and
rendering and export are out of scope, as the slice ticket says.

The implementation is `packages/addon-account/lib/account-reports.ts`, exported
from `@odoo/addon-account` (`computeAccountReport`); tests import only the root
entry point.

## Account classification

Odoo derives `account.account.internal_group` from `account_type` by keeping
the prefix before the first underscore (`account_account.py:716-717`,
`:720-722`): the `income` and `expense` groups are profit-and-loss, the
`asset`, `liability` and `equity` groups are balance-sheet, and `off` is the
off-balance memo group. This slice follows that split. Profit and loss:
`income`, `income_other`, `expense`, `expense_other`, `expense_depreciation`,
`expense_direct_cost`. Balance sheet: the 13 `asset_*`, `liability_*`,
`equity`, `equity_unaffected` and `equity_retained` types. `off_balance` is in
neither statement.

## Mapping table

| Behavior | Odoo 20 | Rewrite | Status |
| --- | --- | --- | --- |
| Account-type classification | `account_type` selection (`account_account.py:66-90`), `internal_group` (`:99-112`), `_get_internal_group` (`:716-717`), `_compute_internal_group` (`:720-722`) | private table in `lib/account-reports.ts` | **Ported and verified against the source classification**: every one of the 20 account types is asserted to land in exactly one statement or neither (`tests/account-reports.test.ts`). How the real balance-sheet report treats off-balance lines is unknown; see below. |
| Journal-item date and range | `account.move.line.date`, related stored `move_id.date` (`account_move_line.py:78-82`) | `AccountReportMoveLine.date`, inclusive range | **Ported for the domain semantics**: a line is kept when `dateFrom <= date <= dateTo`, like an Odoo domain (`>=` and `<=`). Boundary days are unit-tested. |
| Debit, credit and balance | `debit`, `credit`, `balance` (`account_move_line.py:126-141`), `_compute_balance` (`:841-857`), `_compute_debit_credit` (`:860-869`), `_sanitize_vals` (`:2088-2100`, `balance = debit - credit` at `:2099`) | fold in `computeAccountReport` | **Ported and verified**: lines of one account are summed, and each line, section and report total carries `balance = debit - credit`. Unit tests cover several lines per account and the totals. Odoo's SQL sums are not executed here. |
| Report lines and grouping | `account.report.line_ids` (`account_report.py:65`), `groupby` (`:66-71`, `:435`) | account-type sections, one line per account | **Partially ported**: only the grouping by account type and account. The static line hierarchy (`parent_id`, `hierarchy_level`), line codes, expression engines and columns are not ported. |
| Period comparison | `filter_period_comparison` (`account_report.py:185-188`), `default_opening_date_filter` (`:107-120`) | `comparePreviousPeriod` | **Unknown against Odoo**: the comparison computation lives in the enterprise `account_reports` engine, absent from the pinned checkout. The rewrite defines the previous period as the same number of days ending the day before `dateFrom`, and zero-fills the union of grouped accounts so both columns align; that is a rewrite choice, not a parity claim. |
| Opening balances and carryover | `include_initial_balance` (`account_account.py:94-97`), `_compute_include_initial_balance` (`:707-709`), `_search_include_initial_balance` (`:711-714`) | none | **Not ported**: balance-sheet reports normally carry balances from before the date range for these accounts. This slice sums only lines inside the range; the caller supplies opening lines or an opening entry. |
| Rounding and currency | amounts are in company currency, rounded at render time | none | **Not ported**: amounts are summed as doubles with no rounding; the caller rounds with the company currency. |

## Intentional differences

- An inverted period (`dateFrom > dateTo`) raises an error, and so does an
  invalid calendar date; an Odoo domain would simply match nothing.
- With `comparePreviousPeriod`, the rows are the union of both periods,
  zero-filled where a period has no line, so the two columns align. Odoo's
  engine aligns its comparison columns on its static report lines.
- Sections follow the `account_type` selection order, then accounts are sorted
  by id (numeric ids numerically, string ids lexicographically). Odoo's report
  engine orders by account code, which the journal-item input does not carry.

## Verified evidence

- `cd packages/addon-account && bun test`: 199 tests, 345 expects, 17 files,
  all passing. `tests/account-reports.test.ts` has 11 tests and 26 expects: the
  P&L/balance-sheet split over all 20 account types, off-balance exclusion,
  folding by account type and account, inclusive date bounds, an inverted and
  an invalid period, and the previous-period range, calendar length, totals
  and zero-filled rows.
- `cd packages/addon-account && bun check`: no type errors in 115 files.
- From the repository root: `bun fmt`, `bun lint`,
  `bun run lint:boundaries` (622 modules, no violations) and `bun check`
  (13 of 13 tasks) are green.

## Unknown and not claimed

- The `account_reports` engine is not in the pinned checkout: expression
  evaluation, columns, comparison option dates, carryover, and the actual
  profit-and-loss and balance-sheet report line definitions are not verified.
- Whether Odoo's balance sheet displays off-balance (`internal_group = 'off'`)
  journal items is unknown; this slice excludes them from both statements.
- Report domains also filter by company, state, journal, display type and
  reconciliation; the caller supplies already-scoped lines. This slice applies
  only the account-type split and the date range.
- Amounts are floats summed in JavaScript order; Odoo sums SQL numerics and
  works in floats, so bit-for-bit equality of totals on long lists is not
  claimed.
- Initial-balance carryover and currency rounding are not implemented.