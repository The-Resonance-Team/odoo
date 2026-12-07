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
| Posting and state transitions | `_post` / `action_post` and every transition between draft, posted and cancelled | None | **Not ported; unknown.** No posting behavior, sequence locking, tax exigibility or payment state is implemented or claimed. This slice has no state machine. |
| Line-level computes | `account.move.line` computes (balance, amount_currency, tax lines, price unit) | None | **Out of scope** (next slice). |
| Reversals, recurring entries, invoice UI, payment matching | `_reverse_moves`, `_recurring_entries`, invoice views, reconciliation | None | **Out of scope** for this slice. |

## Intentional differences

- Calendar dates are ISO strings instead of Python `date` objects; comparisons
  are the lexicographic order of `YYYY-MM-DD`.
- A missing move date sorts before a present one in the name batch. Odoo's
  Python sort would raise on a mixed `False`/`date` tuple, but `date` is a
  required field, so the case is unreachable there.
- The lock-date functions take effective `user_*` values instead of reading
  company records and lock exceptions.
