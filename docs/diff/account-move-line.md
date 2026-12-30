# Account move line behavior

## Scope

Odoo 20 `account.move.line` carries the amount computes of an invoice or
journal item (currency, name, account, balance, amount in currency), the
per-line tax totals, the default taxes, and the `account.move` tax totals
widget. `AccountMoveLine` storage already exists in `pkg-db`
(`packages/pkg-db/prisma/models/account/account.prisma`); storage does not
establish behavior. This slice adds the behavior as pure functions in
`packages/addon-account`, with `packages/addon-account/index.ts` as the only
entry point and `lib/` private. Tests import only that entry point and their
own `tests/fixtures/`.

The ORM compute/store wiring is out of scope: recordsets, `sudo`, the
language context of product names, stored-origin identity, SQL, and the
creation/update/deletion of journal items. Each pure function takes the
record fields it reads as plain data and names the Odoo field it replaces.

## The pkg-tax seam

No tax math is reimplemented. The port calls these pkg-tax entry points:

- `computeBaseLinesTaxDetails` for the rounded document tax details
  (`_compute_totals`, `_compute_tax_totals`).
- `addAccountingDataInBaseLinesTaxDetails` for the repartition lines,
  accounts, tags and accounting grouping keys that become tax lines.
- `getTaxTotalsSummary` for the tax totals widget.
- `mapTax` and `mapAccount` (`@odoo/pkg-tax/fiscal-position`) for the fiscal
  position of `_compute_tax_ids` and `_compute_account_id`.

## Mapping table

| Odoo 20 method | Source | Status | Notes and evidence |
| --- | --- | --- | --- |
| `_compute_currency_id` | `account_move_line.py:643-651` | ported | `computeMoveLineCurrencyId`. The cogs, invoice and other branches are unit-tested. |
| `_compute_name` | `account_move_line.py:653-713` | ported | `computeMoveLineNames`. `_get_lang` is the caller's: it passes the already-translated product descriptions. `_origin` is passed as the stored name and product id. The payment-term installment naming and the product-description refresh are unit-tested. |
| `_compute_account_id` | `account_move_line.py:725-796` | ported | `computeMoveLineAccountIds`. The SQL fallback accounts and `product_tmpl_id.get_product_accounts` are caller inputs; the previous payment-term account is read from the move lines outside the computed set, like the SQL; the fiscal position mapping is pkg-tax `mapAccount`. Payment-term, product (income/expense/stock valuation) and both fallback branches are unit-tested. |
| `_compute_balance` | `account_move_line.py:841-860` | ported | `computeMoveLineBalance`. Recordset arithmetic is reproduced by id (`existing - outdated + new`). Section, invoice and company-currency lines are unit-tested, including the `-0` of a zero float line. |
| `_compute_amount_currency` | `account_move_line.py:892-899` | ported | `computeMoveLineAmountCurrency`. Company-currency, foreign-currency, zero and already-set lines are unit-tested. |
| `_compute_totals` | `account_move_line.py:1256-1276` | ported, one gap | `computeMoveLineTotals` prepares the product base line (`prepareProductBaseLine`) and reads the rounded details. Gap: the `global_discount` and `down_payment` special types of `_prepare_product_base_line_for_taxes_computation` are not pkg-tax base line fields. Tested against pkg-tax `tax-totals` vectors, included and excluded taxes. |
| `_compute_tax_ids` / `_get_computed_taxes` | `account_move_line.py:1296-1346` | ported | `computeMoveLineTaxIds`. Product and account taxes are caller-filtered by company; the final `_filter_taxes_by_company` is an optional callback. The fiscal position is pkg-tax `mapTax`. Tested against a pkg-tax `fpos-mapping` vector. |
| `account.move._compute_tax_totals` | `account_move.py:1933-1963` | ported, one gap | `computeMoveTaxTotals`. The rounded base lines come from pkg-tax; the summary is `getTaxTotalsSummary`; the `has_biggest_tax_cash_rounding` and `display_in_company_currency` keys are added. Gap: the stored tax lines of `_get_rounded_base_and_tax_lines` (`round_from_tax_lines`, `reapply_currency_rate`) are ORM work outside this slice, and pkg-tax does not support non-deductible lines in the summary yet (pkg-tax #70). Tested against pkg-tax `tax-totals` vectors. |
| Tax line generation of `_sync_tax_lines` (`_prepare_tax_lines`) | `account_tax.py:3103-3200` | ported, pure part | `computeMoveLineTaxLines` aggregates every repartition entry by its pkg-tax accounting grouping key, keeps zero lines only when the key says so, and returns the base-line tag/amount updates. The matching, creation, update and deletion of journal items are out of scope. Tested against pkg-tax `repartition` and `tags` vectors. |

## Out of scope

Reconciliation, matching, payment links, analytic distribution writes and the
ORM compute/store wiring, as the slice ticket says. Also unported:
`_sync_tax_lines`' written journal items, the non-deductible tax line, and the
cash-rounding line synchronization. Minimal journal-item creation/update/deletion
through `account.move.line_ids` commands is described in the
[Web write surface](web-write.md) and the table above.

## Unknown

- The exact stored-tax-line rounding of `_get_rounded_base_and_tax_lines` is
  not verified; it is a gap, not a parity claim.
- Global-discount and down-payment special types of `_compute_totals` are not
  represented by pkg-tax base lines.
- Non-deductible lines in the tax totals summary are rejected by pkg-tax
  (#70).
- `_compute_name`'s language-dependent product text is not compared with
  Odoo; the caller supplies the translated fields.

## Evidence

`packages/addon-account` runs 54 tests with 107 expects (`bun test`): 27 unit
tests of the five line computes and 27 integration tests whose expected values
are verbatim pkg-tax vector cases (fixtures under
`packages/addon-account/tests/fixtures/`, each naming its vector file and
case): `tax-totals-012` (excluded taxes, several lines), `tax-totals-019`
(included taxes, several lines), `repartition-000` (excluded tax line),
`repartition-041` (included refund tax line), `tags-000` (tags) and
`fpos-map-tax-001` (fiscal position). `bun check`, `bun lint` and
`bun run lint:boundaries` are green.

## Minimal web read surface

Source: Odoo 20 at `67611077d3ee`,
`addons/account/models/account_move_line.py:23-180,280-292,386-404,448-454,2403-2425`,
and `account_move.py:138-150`. The schema source is
`packages/pkg-db/prisma/models/account/account.prisma`, model `AccountMoveLine`.
The adapter is `apps/api/src/web/web.models.account-move-line.ts`.

| Surface | Status | Evidence and limits |
| --- | --- | --- |
| Stored read fields | Partial | Exposes `id`, `name`, `display_name`, `move_id`, `move_name`, `journal_id`, `company_id`, `company_currency_id`, `currency_id`, `account_id`, `partner_id`, `date`, `invoice_date`, `date_maturity`, `ref`, `sequence`, `parent_state`, `display_type`, `debit`, `credit`, `balance`, `amount_currency`, `amount_residual`, `amount_residual_currency` and `reconciled`. No accounting computes run; stored amounts and states are returned as-is. |
| Default order | Source-verified | `date desc, move_name desc, id`, from `_order`; tested through `search_read`, including the ascending ID tie-break and pagination. |
| Wire values | Source-mapped | BigInt IDs become numbers; many2one fields return `[id, label]` or `false`; dates return `YYYY-MM-DD` or `false`; Decimal amounts become numbers with zero for SQL NULL. This does not establish precision parity for arbitrary Decimal values or IDs outside JavaScript's safe-integer range. |
| `display_name` | Partial | Uses `_format_aml_name` for the stored description, reference and move name, including duplicate/slash suppression and the English `Draft Entry` fallback. The product-display-name fallback and translated fallback text are not served. |
| Relation labels | Intentional difference | Uses stored move, company and partner names, translated journal/account names through the existing English-first resolver, and currency codes. Odoo's account-code/company context, partner commercial formatting and other co-model display-name overrides are not applied. |
| Metadata | Partial | Source field types, core state/display-type selections and required flags are exposed through `fields_get`; inherited fields, addon selections and full monetary metadata are not covered. |
| Generic web methods | Partial | The existing read/search/field/specification/group engines serve this descriptor. The focused tests cover `read`, `fields_get`, `search_read` and nested `web_read`; they do not verify every generic method against a running Odoo instance. |
| Writes | Partial (comodel target only) | No `writes` descriptor on the descriptor itself: direct generic writes fail as read-only. `accountMoveLineTarget` in `web.writes.account-move-line.ts` serves `account.move.line_ids` CREATE(0)/UPDATE(1) commands for `name`, `date`, `ref`, `date_maturity`, `sequence`, `display_type`, `debit`, `credit`, `balance`, `amount_currency`, `account_id` and `partner_id`, rejecting non-finite amounts, bad dates, negative `debit`/`credit` (no storno), nonzero amounts on note/section lines, ambiguous simultaneous debit/credit/balance combinations and writes to parent-related readonly or computed residual fields (`web.writes.account-move.line-amounts.ts`). CREATE(0) derives `currencyId`, `date`, `journalId`, `companyId`, `companyCurrencyId`, `moveName`, `parentState`, `invoiceDate` and `ref` from the parent `AccountMove` row (`account_move_line.py:48-98, 643-651`), returning 400 when a reference is missing. `resolveLineCommandAmounts` records the command's amount intent using `_inverse_debit`/`_inverse_credit` (`:1800-1814`) and `_compute_balance`/`_compute_debit_credit` (`:841-860`), so an explicit `debit`, `credit` or zero `balance` is never overwritten by a previous nonzero stored balance. Stored opposite-side amounts are normalized from Prisma `runtime.Decimal` objects or numeric strings with `storedAmountNumber`, while raw wire values stay strict finite numbers and malformed stored amounts fail closed (400). `refreshAccountMoveLineRelated` refreshes the stored related columns on existing lines after header edits and reparenting; command `date`/`ref` overrides win only when the header does not set the same field in the same call, and both together are 400. Commands touching a line whose OLD parent is posted/cancelled are rejected by the public `checkMoveEdit` policy (ADR 0016), and affected-parent sets refresh totals on both old and new moves. No currency rate, `amount_currency` recompute, tax/fiscal-position/cash-rounding effects or inverse propagation of line `date`/`ref` to the parent move. Evidence: `web.writes.account-move.hardening*.spec.ts`, `web.writes.relations.parents.spec.ts`, `web.writes.account-move.spec.ts` and `web.writes.account-move.validation.spec.ts` and [Web write surface](web-write.md). |

`apps/web/src/core/network/routes.ts` adds only this model to `ROUTED_MODELS`;
it does not expose `account.move`, `account.account` or `account.journal` as
independent read models. The frontend's generic no-op `onchange` route is
inherited, as documented in [Web write surface](web-write.md).

The existing web read limits still apply: domains and pagination are handled
in memory after loading rows; there are no Odoo ACL or multi-company record
rules here. Complete account views, product/tax/x2many fields and accounting
actions are out of scope. Full runtime and authorization parity remain unknown.

Focused evidence: `apps/api/src/web/web.models.account-move-line.spec.ts`,
`apps/web/tests/routes.test.ts`, `web.writes.account-move.hardening*.spec.ts`
and `web.writes.relations.parents.spec.ts`. These tests use transactional fake
Prisma delegates; they do not claim real PostgreSQL semantics, a
database-backed or a browser-level accounting workflow.
