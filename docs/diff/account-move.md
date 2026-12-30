# Account move behavior

Pure `account.move` behavior lives in `packages/addon-account/lib/` and is
exported from `@odoo/addon-account`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/account/models/account_move.py` unless stated otherwise).
Calendar dates are `YYYY-MM-DD` strings, following the `pkg-tax` convention
(Odoo `fields.Date` is a date without a time or timezone).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Date compute | `_get_accounting_date_source` (`:901-903`), `_compute_date` (`:906-921`) | `computeMoveDate` in `packages/addon-account/lib/move-date.ts` | **Ported** (pure field assignment). Invoices use `invoice_date or date`; non-invoice moves keep `date` or fall back to today; purchase documents run `_get_accounting_date` first while sale documents keep the invoice date (lock dates are not consulted for sale documents in this compute). Evidence: `tests/move-date.test.ts`, 9 tests. Unknown/gap: the ORM recompute triggers Odoo schedules for `line_ids.date` and `name` are side effects and are not ported. |
| Name compute | `_compute_name` (`:999-1016`), over `sequence.mixin` sorting and `_sequence_matches_date` (`sequence_mixin.py:139-159`) | `computeMoveNames` in `lib/move-name.ts` | **Partially ported**: records are sorted by `(date, ref, origin id)` and classified exactly like Odoo (cancelled keeps its name, a not-posted-before move with a date-mismatched sequence resets to no name, a dated unnamed non-draft move asks for the next sequence). Evidence: `tests/move-name.test.ts`. Gap: `_set_next_sequence` (the locked database increment, `sequence_mixin.py:427-449`) and `_inverse_name` (`:2807-2812`) are database side effects and are not ported; the caller performs them. |
| Placeholder name | `_compute_name_placeholder` (`:1018-1027`) | `computeNamePlaceholder` in `lib/move-name.ts` | **Ported**. Returns the next sequence formatted when the move has no name (or `/`), has a date and the journal has no last sequence; otherwise null. Per move type: sale/bank/cash/credit journals use `CODE/YYYY/00000` (four zeros for a staggered fiscal year), other journals `CODE/YYYY/MM/0000`, with `R` for a refund sequence and `P` for a payment sequence. Evidence: `tests/move-name.test.ts`, 13 placeholder cases. |
| Sequence helpers | `_deduce_sequence_number_reset` (`sequence_mixin.py:194-226`), `_get_sequence_format_param` (`:350-390`), `_get_sequence_date_range` (base `:132-141`, account override `:4457-4481`), `_sequence_matches_date` (`:139-159`), `_get_starting_sequence` (`:4410-4445`), `_get_next_sequence_format` (`:451-476`) | `lib/sequence-format.ts`, `lib/sequence-date.ts`, `lib/sequence-start.ts` (implementation, not exported) | **Ported** for the pure parts. Gap: `_get_last_sequence`'s SQL query and anti-regex filtering (`:4345-4408`) and `_locked_increment` are database work; the caller supplies `lastSequence` and `relaxedLastSequence`. Intentional difference: `sequence_override_regex` is translated from Python named-group syntax (`(?P<name>...)`) to JavaScript syntax (`(?<name>...)`) and must be a JavaScript-compatible pattern; exotic Python-only regex constructs are unknown. |
| Currency compute | `_compute_currency_id` (`:1154-1164`) | `computeMoveCurrency` in `lib/move-currency.ts` | **Ported**. First truthy id of (statement line foreign currency, journal currency, move currency, journal company currency), preserving Python's `or` chain (zero ids are skipped, the last operand is returned even when unset). Evidence: `tests/move-currency.test.ts`, 6 tests. |
| Direction sign | `_compute_direction_sign` (`:1196-1203`), `is_outbound` (`:7416-7422`) | `lib/move-type.ts` (implementation) | **Ported** as part of the amount totals: `entry` or an outbound document (`in_invoice`, `out_refund`, `in_receipt`) is +1, everything else -1. |
| Amount totals | `_compute_amount` (`:1210-1290`) | `computeMoveAmounts` in `lib/move-amount.ts` | **Partially ported**: `amount_untaxed`, `amount_tax`, `amount_total`, `amount_untaxed_signed`, `amount_untaxed_in_currency_signed`, `amount_tax_signed`, `amount_total_signed` and `amount_total_in_currency_signed`, in company and document currency. Invoice lines split by display type (tax, product/rounding, payment term); miscellaneous entries count debit lines only; signed zeros follow Python floats. Evidence: `tests/move-amount.test.ts`, 10 tests (zero, one and several lines with taxes). Gap: `amount_residual` and `amount_residual_signed` (`:1280-1290`) are not ported: a draft reads `tax_totals` and a posted move reads payment-term residuals, which belong to the tax and payment slices. |
| Accounting date | `_get_accounting_date` (`:7557-7594`) | `getAccountingDate` in `lib/accounting-date.ts` | **Ported**. Takes the last violated lock date plus one day, then for sale documents caps at the month or year end; for other documents moves a past period to the month end (monthly reset or no sequence) or December 31 (yearly reset). Evidence: `tests/accounting-date.test.ts`, 10 tests with and without lock dates. |
| Lock dates | `_get_violated_lock_dates` (`:7596-7599`) over `res.company._get_violated_lock_dates` (`company.py:875-891`), `_get_lock_date_violations` (`:827-863`), `_get_violated_soft_lock_date` (`:806-824`), `_get_user_fiscal_lock_date` (`:794-805`) | `getViolatedLockDates` and `getUserFiscalLockDate` in `lib/lock-dates.ts` | **Ported** for the comparison and ordering rules: fiscal/hard always, sale and purchase by journal type, tax only when taxes are involved, ordered by date then field. Evidence: `tests/lock-dates.test.ts`, 10 tests. Gap: the caller resolves the effective `user_*` lock dates; parent-company maxima and active `account.lock_exception` records (`company.py:760-792`) are database state and are not ported. |
| Posting and state transitions | `_post` / `action_post` and every transition between draft, posted and cancelled | `planMoveTransition` in `lib/posting-state.ts` | **Partially ported**: the draft/posted/cancel state graph, the immutable-move edit rule and the authorization decision input. See [Account posting](account-posting.md). Unknown: sequence locking, tax exigibility, payment state and every side effect of posting. |
| Line-level computes | `account.move.line` computes (balance, amount_currency, tax lines, price unit) | None | **Out of scope** (next slice). |
| Reversals, recurring entries, invoice UI, payment matching | `_reverse_moves`, `_recurring_entries`, invoice views, reconciliation | `planMoveTransition({ action: 'reverse' })` and `reverseMoveType` in `lib/posting-state.ts` | **Partially ported** for the reversal state plan and move-type map; see [Account posting](account-posting.md). Recurring entries, invoice views, payment matching and the reversal line/reconciliation work are **out of scope** for this slice. |

## Intentional differences

- Calendar dates are ISO strings instead of Python `date` objects; comparisons
  are the lexicographic order of `YYYY-MM-DD`.
- A missing move date sorts before a present one in the name batch. Odoo's
  Python sort would raise on a mixed `False`/`date` tuple, but `date` is a
  required field, so the case is unreachable there.
- The lock-date functions take effective `user_*` values instead of reading
  company records and lock exceptions.

## Web write surface

`apps/api/src/web/web.writes.account-move.ts`,
`web.writes.account-move-line.ts`, `web.writes.account-move.line-amounts.ts`,
`web.writes.account-move.journal.ts`, `web.writes.account-move.guards.ts`,
`web.writes.account-move.related.ts`, `web.writes.account-move.totals.ts` and the
extended `web.models.account-move.ts` / `web.models.account-move-line.ts`
descriptors add an `account.move` write surface served through the generic
engine (`/web/dataset/call_kw`): create, write, unlink, web_unlink, web_save,
copy, default_get and name_create, with the session write policy and strict 400
validation. `line_ids` (`account_move.py:194`, One2many over
`account_move_line.move_id`) is projected as an id list and accepts commands
0-6 in the parent transaction over Prisma `AccountMoveLine.moveId`
(`onDelete: Cascade`, matching `account_move_line.py:43-54`).

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Required header fields | `date` `:131`, `move_type` `:151`, `journal_id` `:169`, `currency_id` `:538` | `accountMoveFields` required flags, `derivedRequiredFields`, `validateAccountMoveValues` | **Partial**: create requires `date`, `move_type` and `journal_id`; `currency_id` and `company_id` are derived only from a stored `AccountJournal` row (`_compute_currency_id` `:1154-1164`, `_compute_company_id` `:934-943`), else 400. Session company, today's date and `_search_default_journal` (`:960-985`) are not ported. Evidence: `web.writes.account-move.validation.spec.ts`. |
| Structural defaults | `state='draft'` `:138-148`, `auto_post='no'` `:296-307`, `review_state='no_review'` `:319-325` | `accountMoveDefaults` | **Partial**: stored NOT NULL defaults only; `state` is readonly and explicit `state` writes fail 400; no auto-post, recurrence or review workflows. `account.move` has no `active` field, so archive/unarchive/toggle_active fail 400 (`odoo/orm/models.py:5282-5297`). |
| `line_ids` commands | `commands.py:Command`, `fields_relational.py:1029-1118 One2many.write_batch`, `account_move.py:194` | `ModelWrites.one2many.line_ids` + `applyOne2ManyCommands` | **Partial**: commands 0-6 run sequentially in the parent transaction; UNLINK(3)/CLEAR(5)/SET(6) delete lines via `onDeleteCascade: true`. Minimal `account.move.line` comodel target (no direct generic line writes) with schema validation and parent-derived stored defaults. No comodel ACLs/domains, onchange recomputation, tax repartition or fiscal-position mapping. Evidence: `web.writes.account-move.spec.ts`, `web.writes.account-move.validation.spec.ts`. |
| Line/header totals | `_compute_balance`, `_compute_debit_credit`, `_inverse_debit`, `_inverse_credit` (`account_move_line.py:841-860, 1800-1810`); `_compute_direction_sign`, `_compute_amount` (`account_move.py:1196-1203, 1210-1273`) | `resolveLineCommandAmounts` + `syncAccountMoveAmounts` | **Partial**: CREATE(0)/UPDATE(1) amount intent is resolved at command time (explicit `balance` or nonzero `debit`/`credit` clears the opposite side; `debit: 0`/`credit: 0` preserves the other side), so later canonicalization never restores a previous nonzero balance; synchronous canonicalization also zeroes note/section lines. Header `amount_untaxed`, `amount_tax`, `amount_total` recompute from stored `amount_currency` by `display_type` and `direction_sign`, and `amount_residual` only for posted invoice-like moves from payment-term `amount_residual_currency` (zero for non-invoice entries). No `amount_currency` rate derivation or currency conversion: a line debit/credit edit that does not also set `amount_currency` leaves header totals on the old stored `amount_currency`. Draft/cancel residuals, `tax_totals`, `amount_*_signed`, payment-term line sync, reconciliation, cash rounding and rounding-line repartition classification are **out of scope** (unknown parity). Stored opposite-side amounts normalize Decimal/numeric-string values via `storedAmountNumber`; malformed stored values fail closed and wire inputs remain strict finite numbers. Evidence: `web.writes.account-move.hardening.spec.ts`, `web.writes.account-move.totals.spec.ts`. |
| Stored related parent fields | `related='move_id.*', store=True` (`account_move_line.py:48-98`), `_compute_currency_id` (`:643-651`) | `refreshAccountMoveLineRelated`, `accountMoveLineCreateDefaults`, `journalDerivedValues` | **Partial**: refreshes `date`, `journalId`, `companyId`, `companyCurrencyId`, `currencyId`, `moveName`, `parentState`, `invoiceDate` and `ref` on existing lines after header edits and reparenting; a journal change derives company/currency from the stored journal and rejects conflicting explicit company/currency (400 + rollback). Command `date`/`ref` overrides win only when the header does not set the same field in the same call; both together are 400. Missing parent or a parent without `currency_id` fails closed (400 + rollback). No inverse write from line `date`/`ref` to the parent move. Evidence: `web.writes.account-move.hardening.related.spec.ts`. |
| Affected parents on relations | `fields_relational.py:1029-1118 One2many.write_batch` | `applyOne2ManyCommands` affected-parent set + `afterCommands` | **Partial**: selected ids and old inverse-FK owners of referenced rows reach totals and related-field refresh in one transaction. The Wave 95 follow-up also collects stored new owners after successful inverse UPDATEs in the shared engine, fixing sales/purchase external destinations; accounting command `move_id` remains readonly, so this does not add an accounting UPDATE transfer API. Existing LINK/SET destinations are selected parents. Evidence: `web.writes.relations.parents.spec.ts`, `web.writes.relations.account-parents.spec.ts`. |
| `create` / `write` / `copy` / `unlink` | `account_move.py:4005 create`, `:4024 write`, `:4229 unlink`, `:3893 copy_data`; ADR 0016 | `web.writes.ts` generic engine + `checkMoveEdit` guards | **Partial**: header values and `line_ids` commands; any non-empty `write`, `web_save`, `unlink` or `web_unlink` on a posted/cancelled move and any command touching a line whose old parent is posted/cancelled returns 400 (`posted_move_immutable` / `cancelled_move_immutable`), while an empty write is a no-op and missing records fail closed. No `_check_balanced`, `_sync_dynamic_lines`, lock dates, sequence generation, chatter/posting effects or line duplication on `copy`. Evidence: `web.writes.account-move.hardening.policy.spec.ts`. |

Focused evidence: `apps/api/src/web/web.account-move.spec-support.ts`, the
`web.writes.account-move*.spec.ts` suites (including four hardening specs) and
`web.writes.relations.parents.spec.ts` use transactional fake Prisma delegates;
they do not claim real PostgreSQL constraint, cascade or isolation behavior,
nor database-backed or browser-level accounting parity.
The frontend routes supported `account.move` write methods to the guarded
rewrite dispatcher (`apps/web/src/core/network/routes.ts:WRITABLE_MODELS`).
Direct `account.move.line` writes remain unsupported. Evidence:
`apps/web/src/core/network/routes.spec.ts` failed before the route entry and
passes after it. See [Web write surface](web-write.md) for the full mapping.

### Shared affected-parent correction compatibility (wave 95 follow-up)

The shared engine's pre-existing external-destination UPDATE gap is corrected
without changing `syncAccountMoveState`, amount arithmetic or immutability guards.
`web.writes.relations.account-parents.spec.ts` preserves readonly `move_id`,
unselected-old-owner UPDATE totals, LINK followed by amount UPDATE, multi-parent
visit order, explicit related-field overrides, posted-old-owner refusal and late
injected FK rollback through both dispatcher methods. This is accounting
compatibility coverage, not proof that the now-fixed external-inverse UPDATE
defect was reachable through accounting's readonly command surface.

Exact shared red/green counts and limits are recorded in
[the web-write correction](web-write.md#inverse-update-affected-parent-correction-wave-95-follow-up).
These tests use transactional doubles; the injected FK error is not database
constraint evidence. Separate coordinator-owned Wave 95 PostgreSQL/HTTP checks
also verify readonly `move_id` rejection and unchanged captured header/line state;
the [canonical runtime evidence](sale-order.md#independent-verification-after-the-correction-2026-12-30)
records exact counts, cleanup and limits. No live-Odoo differential is claimed.

### PostgreSQL smoke evidence (2026-12-30)

A coordinator-run local smoke check used the migrated PostgreSQL database,
real Prisma delegates and `callModel`, with an isolated QA journal and account.
Before the stored-numeric fix, 10 of 12 cases passed: the two failures erased
the opposite stored debit/credit when its value was a Prisma `Decimal2`.
After the fix (`d5289f3b4`, integrated as `c6e0b4fcb`), all 12 cases passed:

- Missing required date is rejected; stored journal company/currency defaults
  and CREATE(0) line creation succeed.
- UPDATE(1) preserves debit intent, explicit balance zero and the opposite
  stored Decimal amount when debit or credit is cleared.
- Header date/ref changes refresh existing lines.
- A late foreign-key failure rolls back the earlier header and line changes.
- LINK(4) refreshes old and new parent totals and the line's related date.
- Posted moves reject write, web_save, unlink and web_unlink; a draft cannot
  take a posted move's line.
- Draft unlink cascades its own accounting lines.

The check removed only its captured QA journal/account and their moves.
This is database-backed smoke evidence, not a differential Odoo run, a
concurrency/isolation proof or complete browser accounting parity. Wave 90
closed the HTTP dispatcher's session-propagation gap: a valid login now reaches
the write policy on all four call_kw / call_button route variants. A separate
coordinator HTTP smoke check verified stored partner create/write/read/unlink,
anonymous and revoked-session write refusal, and cross-origin CSRF refusal;
see [Web session and login/logout](web-session.md). That check does not establish
accounting HTTP or browser parity. A complete browser accounting flow remains
unverified, and a contact-list browser check exposed a separate frontend
template-registration defect documented in the same session ledger.
