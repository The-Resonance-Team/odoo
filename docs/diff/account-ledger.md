# Account ledger behavior

## Scope

The partner ledger is a read aggregation over posted `account.move.line`
records grouped by partner: an opening balance before the date range, the
in-range lines in a deterministic order with a running balance, and
debit/credit/balance totals per partner and per account. This slice adds the
pure aggregation to `packages/addon-account` (`computePartnerLedger`,
`index.ts` is the only entry point). Rendering, the report engine, PDF/export
and multi-currency display are out of scope, as the slice ticket says.

The ORM read/group wiring is out of scope too: the aggregation takes stored
field values as plain data and does not run domains, SQL, `read_group` or
access checks.

## Mapping table

| Odoo 20 source | Source | Status | Notes and evidence |
| --- | --- | --- | --- |
| `account.move.line` read fields (`partner_id`, `account_id`, `date`, `move_name`, `debit`, `credit`, `balance`, `amount_currency`, `currency_id`, `parent_state`) | `account_move_line.py:68-190` | mapped as input | `PartnerLedgerLine` carries the stored values. `amount_currency` is not aggregated because multi-currency display is out of scope; `currency_id` is only carried through. `parent_state` filtering is the caller's. |
| `account.move.line._order` | `account_move_line.py:32` | intentional difference | Odoo orders `date desc, move_name desc, id`; the ledger orders ascending `(date, move_name, id)` as the ticket specifies. Ties on numeric ids are unit-tested (2 before 10). |
| `_compute_cumulated_balance` | `account_move_line.py:975-1078` | related, not equal | Odoo's running balance is list-view only, in descending order, resets each fiscal year and is limited to one account with one company currency. `computePartnerLedger` produces one ascending running balance over the range, starting from the opening balance. |
| Partner Ledger action | `account_move_views.xml:2056-2068` | mapped as caller filters | The community action is a grouped `account.move.line` list with `posted`, trade payable/receivable, unreconciled and group-by-partner search defaults. Those filters are applied before the aggregation; the aggregation takes already-filtered posted lines. |
| `read_group` aggregates `balance:sum`, `debit:sum`, `credit:sum` | ORM aggregate | ported | Totals are plain sums of the input fields, with no rounding, like the SQL aggregate. |
| Partner Ledger report query (Enterprise `account_reports`) | not in the checkout | unknown | No partner ledger report implementation exists in the Odoo 20 checkout, so its opening-balance definition, reconciliation/residual handling and currency columns cannot be verified. |

## Out of scope

Rendering, the report engine, PDF/export, multi-currency display,
reconciliation and residual matching, and the ORM read/group wiring, as the
slice ticket says.

## Unknown

- The Enterprise partner ledger report's opening-balance query is not
  verified: the report module is not in the checkout.
- The report's treatment of reconciled or unreconciled lines and of residual
  amounts is unknown; the aggregation reports the stored balances it is given.
- Currency columns and the display of foreign-currency amounts are unknown;
  only the company-currency fields are aggregated.

## Evidence

`packages/addon-account` runs 195 tests with 347 expects (`bun test`); 7 of
them cover `computePartnerLedger`: an empty ledger, one partner across dates
with order and running-balance checks, order tie-breaks, a date range with an
opening balance, a partner with only opening lines, several partners and
accounts, and an inverted range. `bun check`, `bun lint` and
`bun run lint:boundaries` are green.
