# Account payment behavior

Pure `account.payment` behavior lives in `packages/addon-account/lib/` and is
exported from `@odoo/addon-account`. The functions take plain values: no ORM,
recordset, database, company-dependent property or translation. Odoo references
are to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/account/models/account_payment.py`).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Name compute | `_compute_name` (`:452-461`) | `computePaymentName` in `packages/addon-account/lib/account-payment.ts` | **Partially ported**: a paid or reconciled payment with no name, or a name differing from its move's, takes the move name; an unnamed move returns `needsSequence` instead of a name. Evidence: `tests/payment-defaults.test.ts`, 8 tests. Gap: `ir.sequence.next_by_code('account.payment')` is a database side effect and stays with the caller; the ORM recompute triggers are not modeled. |
| Commercial entity | `_compute_commercial_partner_id` (`:464-466`) | `computePaymentCommercialPartnerId` in `lib/account-payment.ts` | **Ported** (pure field assignment): the partner's commercial entity, or no value for an empty partner. The caller resolves the partner record. Evidence: `tests/payment-defaults.test.ts`, 3 tests. |
| Journal compute | `_compute_journal_id` (`:469-487`) | `computePaymentJournalId` in `lib/account-payment.ts` | **Ported** for the decision: a new payment takes the partner's default payment-method journal for its type when set; otherwise an unset or other-company journal becomes the first bank, cash or credit journal of the payment company (or the env company), including shared journals. Evidence: `tests/payment-defaults.test.ts`, 9 tests. Gap: the company-dependent partner property and the `account.journal` search are the caller's; `journals` must be supplied in Odoo `_order` (`sequence, type, code`). |
| Company compute | `_compute_company_id` (`:490-493`) | `computePaymentCompanyId` in `lib/account-payment.ts` | **Ported** for the decision: the payment company is kept when the journal company is among its `parent_ids`, otherwise it becomes the first accessible branch. Evidence: `tests/payment-defaults.test.ts`, 5 tests. Gap: `res.company._accessible_branches` depends on the user's allowed companies and record rules; the caller supplies the ordered branch ids, and `parent_ids` from `parent_path`. |
| State compute | `_compute_state` (`:496-518`) | `computePaymentState` in `lib/payment-state.ts` | **Partially ported**: an unset state becomes draft; a paid or reconciled payment with a move becomes reconciled when its liquidity residuals are zero at the company currency rounding, and paid otherwise; a paid payment whose reconciled invoices or bills are all paid, with a non-`asset_cash` outstanding account, becomes reconciled. An empty invoice or bill set is not "all paid". Evidence: `tests/payment-state.test.ts`, 12 tests. Gap: `_seek_for_lines` is not ported, so the caller supplies the liquidity residuals; `env.add_to_compute(is_matched)` is returned as `recomputeIsMatched`. |
| Company-currency amount | `_compute_amount_company_currency_signed` (`:583-594`) | `computePaymentAmountCompanyCurrencySigned` in `lib/payment-amount.ts` | **Ported**: with a move, the sum of the liquidity lines' balances; otherwise the signed amount converted to the company currency at the payment date (rounding to the company currency, unset currency treated as the company currency like Odoo's `self or to_currency`). Evidence: `tests/payment-amount.test.ts`, 6 tests. Gap: the liquidity line selection is the caller's; currency rate rows and the root company come from `pkg-currency`. |
| Signed amount | `_compute_amount_signed` (`:597-602`) | `computePaymentAmountSigned` in `lib/payment-amount.ts` | **Ported**: the amount is negated for an outbound payment, including the negated float zero, and unchanged otherwise. Evidence: `tests/payment-amount.test.ts`, 3 tests. |
| Payment method line | `_compute_payment_method_line_id` (`:632-649`) | `computePaymentMethodLineId` in `lib/account-payment.ts` | **Ported** for the decision: the partner's default line for the type when available, else the current line, else the first available line's stored origin, else no line. Evidence: `tests/payment-defaults.test.ts`, 5 tests. Gap: new-record identity (`NewId` versus `_origin`) is modeled by caller-supplied `id`/`originId` refs; the available lines come from the journal. |
| Payment line split | `_seek_for_lines` (`:250-278`) with `_get_valid_liquidity_accounts` (`:280-288`) | None | **Not ported; gap.** The split needs the journal's default and payment-method accounts plus the outstanding account, and feeds both the state and company-currency amount computes. Callers of those computes must supply the classified liquidity lines until a later slice ports it. |
| Registration wizard | `account.payment.register` and `_create_payments` | None | **Out of scope** for this slice. |
| Bank statement reconciliation and matching | Statement lines, reconciliation widget, `_compute_reconciliation_status` (`:520-548`) | None | **Out of scope** for this slice; `is_reconciled`/`is_matched` are not ported. |
| Payment providers and routes | `payment` provider models, portal and webhook routes | None | **Out of scope** for this slice. |

## Unknowns

- The exact Odoo behavior with a falsy `payment_type` in `_compute_journal_id`
  is unreachable in practice (the field is required): the code would build a
  `property_None_payment_method_line_id` field name. The port returns no
  partner default in that case instead of asserting an error behavior.
- The ordering of the journal fallback search depends on the database's
  `ORDER BY sequence, type, code` with nullable `sequence`; the port takes the
  caller's ordered list and does not re-sort it.
