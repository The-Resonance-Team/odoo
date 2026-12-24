# Account payment interco

## Scope

Odoo 20 `account_payment_interco` reconciles intercompany payments with their
invoices when the invoice is posted. Its Python side is
`models/account_move.py` (138 lines), `models/res_company.py` (26) and
`models/res_config_settings.py` (24); the rest is the settings view
(`views/res_config_settings_views.xml`) and translations. The addon has no
JavaScript.

The rewrite lives in `packages/addon-account-payment-interco`: one root entry
point, `index.ts`, with `lib/interco-filter.ts` (move filter and clearing
payment selection), `lib/interco-clearing.ts` (counterpart amounts, converted
paid total and settlement balance), `lib/interco-entries.ts` (entry values),
`lib/payment-lines.ts` (`_seek_for_lines`) and `lib/company-settings.ts` (field
metadata and domain decisions) private. Tests import only the root file. The
package imports only `@odoo/pkg-currency` (currency rounding, comparison and
unrounded conversion) and is in tier 4 of `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_payment_interco/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-account-payment-interco` and
unit-tested; it does not mean the ORM creation, posting or reconciliation is
ported.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_interco_filter_moves` | `9-30` | `isIntercoMove` | **Ported, verified**: invoice type, pending payment state, both companies' clearing journal, direction accounts, every payment company different from the move company, and one in-process or paid payment from another company that has a clearing journal. `tests/interco-filter.test.ts` covers sale, purchase, credit notes, receipts of the type predicates, missing accounts or journal, wrong payment states and same-company payments. |
| `_post` | `32-39` | `selectClearingPaymentIds` | **Ported** for the decision: authorized or done transactions, deduplicated payment ids. Posting, the loop and the `_check_interco_clearing` calls are **Out of scope**. Evidence: `tests/interco-filter.test.ts`. |
| `_check_interco_clearing`: counterpart amounts | `49-57` | `computeClearingAmounts`, `computeIntercoPaidTotal` | **Ported, verified**: negated counterpart balance and amount-currency sums, and the absolute unrounded conversion to the invoice currency, skipping payments without counterpart lines. Evidence: `tests/interco-clearing.test.ts`. |
| `_check_interco_clearing`: other company account | `59-63` | `selectOtherIntercoAccount` | **Ported, verified**: payable on a sale, receivable on a purchase. |
| `_check_interco_clearing`: payment clearing entry | `64-89` | `buildPaymentClearingEntry` | **Ported** for the entry values (journal, memo reference, two lines in the payment currency). Creating, posting and reconciling are **Out of scope**; `categorizePaymentLines` ports the `_seek_for_lines` dispatch. Evidence: `tests/interco-clearing.test.ts`. |
| `_check_interco_clearing`: settlement inputs | `91-94` | `summarizeInvoiceLines` | **Ported, verified**: the receivable/payable lines, their first account and summed balance. |
| `_check_interco_clearing`: settlement balance | `95-106` | `computeSettlementBalance` | **Ported, verified**: the whole document when the paid amount covers it at the invoice rounding (a conversion rounding difference included), otherwise the company-rounded paid proportion keeping the balance's sign. `tests/test_interco_clearing.py:TestIntercoClearingPartialPayment` motivates the partial branch. |
| `_check_interco_clearing`: move company account | `108-112` | `selectSelfIntercoAccount` | **Ported, verified**: receivable on a sale, payable on a purchase. |
| `_check_interco_clearing`: settlement entry | `114-138` | `buildSettlementEntry`, `buildIntercoLabel`, `buildSettlementRef` | **Ported** for the label, the `Interco Settlement - <memos>` reference and the two company-currency lines. Creating, posting and reconciling are **Out of scope**. Evidence: `tests/interco-clearing.test.ts`. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method or field | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account_interco_clearing_journal_id` | `8-14` | `INTERCO_COMPANY_FIELDS[0]`, `isValidIntercoClearingJournal` | **Ported** for the label, help text and general-journal domain as data; field storage and `check_company` are **Out of scope**. Evidence: `tests/company-settings.test.ts`. |
| `account_interco_payable_id` | `15-20` | `INTERCO_COMPANY_FIELDS[1]`, `isValidIntercoAccount` | **Ported** for the label, help text and reconcilable liability_payable domain as data; storage is **Out of scope**. |
| `account_interco_receivable_id` | `21-26` | `INTERCO_COMPANY_FIELDS[2]`, `isValidIntercoAccount` | **Ported** for the label, help text and reconcilable asset_receivable domain as data; storage is **Out of scope**. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the three related fields | `7-24` | `INTERCO_SETTING_FIELDS` | **Ported** as metadata: names, comodel, related path, `readonly=False` and `check_company`. The transient model, related wiring and the settings view are **Out of scope**. Evidence: `tests/company-settings.test.ts`. |

### Dependency `account.payment` (`addons/account/models/account_payment.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_valid_payment_account_types` | `247-248` | `categorizePaymentLines` | **Ported, verified**: receivable and payable lines are counterparts. |
| `_seek_for_lines` | `250-279` | `categorizePaymentLines` | **Ported, verified**: liquidity, counterpart and write-off grouping, then the lone write-off filling a missing liquidity or counterpart group. The liquidity account set is the caller's. Evidence: `tests/payment-lines.test.ts`. |

### Predicates from `account`

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.move.is_invoice` | `addons/account/models/account_move.py:7387-7388` | `isInvoiceMoveType` | **Ported, verified**: sale or purchase document, receipts excluded. |
| `account.move.is_sale_document` | `addons/account/models/account_move.py:7400-7401` | `isSaleDocumentType` | **Ported, verified**: customer invoice or credit note. |
| `account.move.is_purchase_document` | `addons/account/models/account_move.py:7410-7411` | `isPurchaseDocumentType` | **Ported, verified**: vendor bill or credit note. |
| `account.move.is_inbound` | `addons/account/models/account_move.py:7414-7415` | `isInboundMoveType` | **Ported, verified**: receipts included, as Odoo's default. |
| `account.move.is_outbound` | `addons/account/models/account_move.py:7421-7422` | `isOutboundMoveType` | **Ported, verified**: receipts included, as Odoo's default. |

### Currency primitives

`res.currency.round`, `compare_amounts` and `_convert(round=False)` are
`@odoo/pkg-currency`'s `roundCurrency`, `compareCurrencyAmounts` and
`convertUnrounded`; this package does not reimplement them.

## Gaps

- Storage-backed behavior stays with the caller: the `res.company` and
  `res.config.settings` Many2one fields, their `check_company`, the related
  wiring, the settings view and translations are not ported. Only their
  metadata, labels, help text and domain decisions are.
- The ORM orchestration of `_post` and `_check_interco_clearing` is out of
  scope: recordset filtering, `ensure_one`, `sudo`, `Command.create`, move
  creation, `action_post`, `reconcile`, and the partner/company display-name
  reads. Entry values are returned as plain objects.
- `_seek_for_lines` needs `_get_valid_liquidity_accounts` (journal default
  account, payment method line accounts, outstanding account); the caller
  resolves them into `isLiquidityAccount`.
- Currency rate selection needs the company, date and rate rows; the caller
  supplies them together with both roundings.
- `_check_interco_clearing` indexes `payments[0]`; with no payment Odoo raises
  IndexError. `buildSettlementEntry` requires the first payment's ids instead.
- The Odoo tests are integration tests (payment providers, payment
  transactions, sale and purchase orders). Only their pure expectations are
  ported: a quarter payment leaves three quarters due, a covered document is
  settled entirely, and the settlement entry balances the interco account
  against the invoice line. The reconciled and residual assertions are ORM
  behavior and are not ported.
- Unknown: no differential run against Odoo. Expected values come from the
  source and the cited Odoo tests. The multi-payment settlement uses the first
  payment's partners, as Odoo does, but that combination is not exercised by
  the Odoo tests.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`;
  record ids are numbers and currency ids are `bigint`, as `pkg-currency`
  defines them.
- Entry values are plain camelCase objects: Odoo's `Command.create` line
  tuples become a `lines` array.
- Domains keep Odoo's tuple shape with JavaScript `true` for Python `True`.
- Messages are the English source strings; the settlement reference is
  formatted rather than translated.