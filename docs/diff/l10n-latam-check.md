# LATAM checks

## Scope

Odoo 20 `l10n_latam_check` manages own checks and third-party checks: the
`l10n_latam.check` model, extensions of `account.payment`, `account.journal`,
`account.payment.method`, `account.move`, `account.move.line` and the chart
template, the payment register and mass transfer wizards, the payment receipt
report and the data, views, security and translations. Its Python is roughly
900 lines; the rest is XML, CSV, PO and QWeb.

The rewrite lives in `packages/addon-l10n-latam-check`: one root entry point,
`index.ts`, with the implementation private under `lib/`. Tests import only
the root file. The package depends on `@odoo/addon-account` for the shared
account selections and on `@odoo/pkg-currency` for `is_zero` and currency
conversion, so it is an addon of the fourth tier in
[`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_latam_check/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM compute wiring, the writes or the recordset iteration are ported.
Odoo's `False` is `null` in the rewrite, and "delegate to `super()`" is a
`null` result the caller distinguishes from a computed value. Every method
that Odoo computes over a recordset is ported for one record; the caller loops.

## Method mapping

### `l10n_latam.check` (`models/l10n_latam_check.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields (`payment_id`, `operation_ids`, `on_hand`, `current_journal_id`, `name`, `issuer_vat`, `payment_date`, `amount`, `outstanding_line_id`, `issue_state`, related payment fields, `bank_account_id`) | `12-78` | none | **Out of scope**: field storage and compute wiring; the values are inputs of the pure functions. |
| `_unique` unique index | `81` | none | **Out of scope**: SQL partial unique index. |
| `_onchange_name` | `83-86` | `formatCheckNumber` | **Ported**: Python `zfill(8)`, sign kept in front, empty name untouched. `tests/check-state.test.ts`. |
| `_compute_on_hand` | `88-95` | `computeOnHand` | **Ported**: current journal type is `cash`. `tests/check-operations.test.ts`. |
| `_compute_sql_on_hand` | `97-101` | none | **Out of scope**: SQL expression for search. |
| `_compute_current_journal` | `103-114` | `computeCurrentJournalId` | **Ported**: last operation's journal only when inbound. `tests/check-operations.test.ts`. |
| `_compute_issue_state` | `116-131` | `computeIssueState` | **Ported**: null unless own checks with an outstanding line, voided/debited on a full reconciliation by account type, handed otherwise. `tests/check-state.test.ts`. |
| `_compute_bank_account_id` | `133-138` | `computeBankAccountId` | **Ported**: new third-party checks take the partner's first bank account. `tests/check-state.test.ts`. |
| `_prepare_void_move_vals` | `140-166` | `prepareVoidMoveVals` | **Ported**: both line values, the second negated; `Command.create` is the caller's. `tests/check-state.test.ts`. |
| `action_void` | `168-183` | `voidPaymentLineIds` | **Gap**: the reconciliation, reversal posting and matching stay with the ledger. Only the receivable/payable line filter is ported. |
| `_get_operations` | `185-198` | `getCheckOperations` | **Ported**: confirmed only, sorted by date, move create date (or write date), origin id; the union deduplicates by id. `tests/check-operations.test.ts`. |
| `_get_last_operation` | `200-201` | `getLastOperation` | **Ported**. `tests/check-operations.test.ts`. |
| `_compute_company_id` | `203-208` | `computeCompanyId` | **Ported**: last operation's company, else the payment's. `tests/check-operations.test.ts`. |
| `button_open_payment` | `210-212` | none | **Out of scope**: record action. |
| `button_open_check_operations` | `214-231` | `checkOperationsAction` | **Ported**: the window action dict (views, context, domain). The view id is an input. `tests/check-operations.test.ts`. |
| `action_show_reconciled_move`, `action_show_journal_entry`, `_get_reconciled_move` | `233-244` | none | **Out of scope**: recordset navigation and record actions. |
| `_constrains_min_amount` | `246-250` | `minimumCheckAmountError` | **Ported**: the ValidationError message. `tests/check-state.test.ts`. |
| `_compute_issuer_vat` | `252-257` | `computeIssuerVat` | **Ported**. `tests/check-state.test.ts`. |
| `_clean_issuer_vat` | `259-266` | `cleanIssuerVat` | **Ported (decision)**: compacts only with a VAT, a company country and a country VAT module that has `compact`. **Gap**: the stdnum module is not in this repository, so the caller supplies `compact`. `tests/check-state.test.ts`. |
| `_check_issuer_vat` | `268-272` | none | **Gap**: `res.partner._run_vat_checks` is not ported in this repository. |
| `_unlink_if_payment_is_draft` | `274-278` | `checkUnlinkError` | **Ported**: the UserError message. `tests/check-state.test.ts`. |

### `account.payment` (`models/account_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the five check fields and the `amount` override | `9-26` | none | **Out of scope**: field storage and compute wiring. |
| `_check_move_id` | `28-36` | `checkMoveIdError` | **Ported**: the ValidationError message when a check payment has no move and no outstanding account. `tests/payment-checks.test.ts`. |
| `_compute_l10n_latam_checks_amount` | `38-46` | `computeChecksAmount` | **Ported**: sum of the matching collection, zero otherwise. `tests/payment-checks.test.ts`. |
| `_compute_amount` | `48-51` | `computePaymentAmountFromChecks` | **Ported**: the checks amount for check methods; null means the base amount stays. `tests/payment-checks.test.ts`. |
| `_is_latam_check_payment` | `53-60` | `isLatamCheckPayment` | **Ported** for the three code lists. `tests/payment-methods.test.ts`. |
| `action_post` | `62-81` | `shouldRemoveNewChecks`, `shouldRemoveMoveChecks`, `postValidationError`, `shouldRelinkChecks` | **Ported (decisions)**: the unlink filters, the skip-remove context, the bullet error and the relink condition. **Out of scope**: the writes, the unlink and the actual post. `tests/payment-checks.test.ts`. |
| `_get_latam_checks` | `83-90` | `latamCheckSource` | **Ported**: which collection is read, null for Odoo's empty recordset. `tests/payment-checks.test.ts`. |
| `_get_blocking_l10n_latam_warning_msg` | `92-133` | `blockingWarningMessages` | **Ported**: currency and amount mismatch, unposted checks (with Odoo's Python list repr), moved check, already in hand and prior-date messages. The `format_date` locale is a callback. `tests/payment-warnings.test.ts`. |
| `_get_reconciled_checks_error` | `135-141` | `reconciledChecksError` | **Ported**: the UserError message with the check lines. `tests/payment-warnings.test.ts`. |
| `_check_no_later_operation` | `143-161` | `blockedLaterOperations`, `laterOperationError` | **Ported**: the chain-prefix rule and the UserError message. `tests/payment-undo.test.ts`. |
| `action_cancel`, `action_draft` | `163-171` | none | **Out of scope**: workflow wiring; the two guards they call are ported above. |
| `_l10n_latam_check_unlink_split_move` | `173-180` | `splitMoveCleanupAction` | **Ported (decision)**: clear the outstanding line or draft and unlink its move. The writes are the ledger's. `tests/move.test.ts`. |
| `_compute_l10n_latam_check_warning_msg` | `182-218` | `checkWarningMessage` | **Ported (decision)**: the bullet composition and duplicate warning text. **Out of scope**: the duplicate search (the caller passes the found display names). `tests/payment-warnings.test.ts`. |
| `_get_trigger_fields_to_synchronize` | `220-223` | `triggerFieldsToSynchronize` | **Ported**: the extended tuple. `tests/payment-checks.test.ts`. |
| `_prepare_move_liquidity_lines` | `225-260` | `prepareMoveLiquidityLines` | **Ported**: one line per check, signed amount, converted balance through `pkg-currency`, own-check link. Null means `super()`. `tests/payment-liquidity.test.ts`. |
| `_compute_destination_account_id` | `262-268` | `computeDestinationAccountId` | **Ported**: the transfer account override. `tests/payment-checks.test.ts`. |
| `_is_latam_check_transfer` | `270-273` | `isLatamCheckTransfer` | **Ported**. `tests/payment-checks.test.ts`. |

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_outbound_payment_methods` | `7-15` | `defaultOutboundPaymentMethodCodes` | **Ported**: Argentina adds the available own-check and returned-check methods. `tests/payment-methods.test.ts`. |
| `_get_reusable_payment_methods` | `17-22` | `reusablePaymentMethods` | **Ported**. `tests/payment-methods.test.ts`. |
| `create` | `24-50` | `journalOutstandingAccountPlan` | **Ported (decision)**: which unset payment method lines get the 1.1.1.02.003 / .004 accounts, inbound first. **Out of scope**: the searches and writes. `tests/journal.test.ts`. |

### `account.payment.method` (`models/account_payment_method.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_payment_method_information` | `7-15` | `paymentMethodInformation` | **Ported**: the five `multi` methods and their journal types. `tests/payment-methods.test.ts`. |

### `account.chart.template` (`models/account_chart_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_third_party_checks_country_codes` | `8-12` | `thirdPartyChecksCountryCodes` | **Ported**: `['AR']`. `tests/chart-template.test.ts`. |
| `_get_latam_check_account_journal` | `14-58` | `latamCheckJournalTemplateValues` | **Ported**: the two cash journals and their line descriptors for Argentina, null elsewhere. `Command.create` and xmlids are modeled as codes and account keys; `_()` is not ported. `tests/chart-template.test.ts`. |
| `_get_latam_check_outstanding_account_account` | `60-78` | `latamCheckOutstandingAccountTemplateValues` | **Ported**: the two accounts, with the parent xmlid kept as its code prefix. `tests/chart-template.test.ts`. |

### `account.move` and `account.move.line`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `button_draft` | `models/account_move.py:8-12` | `isOwnCheckOriginPayment` | **Ported (predicate)**: which moves trigger the split-move cleanup. The button is the ledger's. `tests/move.test.ts`. |
| `l10n_latam_check_ids` | `models/account_move_line.py:5-8` | none | **Out of scope**: related field storage. |

### Payment register wizard (`wizard/account_payment_register.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the three check fields | `8-17` | none | **Out of scope**: field storage. |
| `_compute_l10n_latam_checks_amount` | `19-27` | `computeChecksAmount` | **Ported** by the same function as the payment compute. `tests/payment-checks.test.ts`. |
| `_compute_amount` | `29-33` | `computePaymentAmountFromChecks` | **Ported**: the wizard calls `super()` first and then overrides. `tests/payment-checks.test.ts`. |
| `_compute_currency_id` | `35-40` | `computeRegisterCurrencyId` | **Ported**: moved checks force the first check currency. `tests/payment-register.test.ts`. |
| `_is_latam_check_payment` | `42-49` | `isLatamCheckPayment` | **Ported**, same lists. `tests/payment-methods.test.ts`. |
| `_create_payment_vals_from_wizard` | `51-68` | `createPaymentValsFromWizard` | **Ported**: the create and link values; null means nothing added. `tests/payment-register.test.ts`. |
| `action_create_payments` | `70-82` | `registerPaymentError` | **Ported**: the first UserError, else null. `tests/payment-register.test.ts`. |

### Payment register check wizard (`wizard/l10n_latam_payment_register_check.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the check fields | `16-25` | none | **Out of scope**: field storage. |
| `_onchange_name` | `27-30` | `formatCheckNumber` | **Ported** by the same function as the check onchange. `tests/check-state.test.ts`. |
| `_compute_issuer_vat` | `32-37` | `computeIssuerVat` | **Ported**, same decision on the register's method line. `tests/check-state.test.ts`. |
| `_clean_issuer_vat` | `39-45` | `cleanIssuerVat` | **Ported (decision)**; the stdnum module is a gap as above. `tests/check-state.test.ts`. |
| `_compute_bank_account_id` | `47-52` | `computeBankAccountId` | **Ported**, same decision. `tests/check-state.test.ts`. |

### Mass transfer wizard (`wizard/l10n_latam_payment_mass_transfer.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the wizard fields and the `to_journal_id` domain | `10-35` | `massTransferDestinationDomain` | **Out of scope** for the fields; **Ported** for the domain. `tests/mass-transfer.test.ts`. |
| `default_get` | `37-53` | `massTransferDefaultError`, `massTransferDefaultValues` | **Ported (decision)**: the active-model guard and the requested defaults; the browse/exists is the caller's. `tests/mass-transfer.test.ts`. |
| `_check_source_journal` | `55-59` | `checkSourceJournal` | **Ported**: the source validation first, then the journal mismatch message. `tests/mass-transfer.test.ts`. |
| `_get_source_journal` | `61-78` | `sourceJournal` | **Ported**: the five ValidationError messages in Odoo's order and the returned journal. `tests/mass-transfer.test.ts`. |
| `_create_payments` | `80-146` | `checkTransferAccounts`, `selectOutboundTransferMethodLine`, `selectInboundTransferMethodLine`, `transferPaymentPlan`, `transferMessageBodies`, `shouldReconcileTransferLine` | **Ported (decisions)**: the transfer-account guard, method-line selection, the two payment values, the cross-link messages and the reconciliation filter. **Out of scope**: creating, posting and reconciling. `tests/mass-transfer.test.ts`. |
| `action_create_payments` | `148-151` | none | **Out of scope**: action dict. |

### Data, views, reports, security and translations

| Odoo 20 files | Status |
| --- | --- |
| `data/account_payment_method_data.xml` | **Out of scope**: ORM data loading. The five codes are constants in `lib/payment-methods.ts`; the `@es_419` names are translations. |
| `views/`, `wizard/*_views.xml`, `security/ir.access.csv`, `i18n/` | **Out of scope**: UI, access rules and translations. The `_()` source strings are returned untranslated. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-latam-check/tests/`:
check number padding (including signs), issue states for handed/debited/voided/null,
bank account and issuer VAT selection, minimum amount and unlink messages, void
move values, operation ordering and deduplication, current journal and on-hand,
company selection, the operations action, checks amount and payment amount,
method code lists and information, journal default methods and outstanding
account plan, blocking warning messages (including Odoo's double space and the
Python list repr), warning composition and duplicate text, reconciled-check
error, chain-prefix undo guard, liquidity line values and conversion, payment
register values and guards, mass transfer source-journal validations and
payment plan, chart template fragments and the move cleanup predicate.

Unknown or not implemented:

- ORM fields, compute/store wiring, onchange plumbing, recordset iteration,
  writes, posting, reconciliation and sequences.
- The duplicate-check search, the `res.partner` VAT validation and the stdnum
  country modules.
- Views, reports, security, translations and the `@es_419` names.
- Locale-dependent `format_date` output (the caller supplies the formatter) and
  the mixed date/datetime comparison Odoo would hit when a payment has no date.
- Full Python `repr` escaping in the unposted-checks message beyond quotes and
  backslashes.

Evidence: `odoo-old/addons/l10n_latam_check/**`,
`odoo-old/addons/account/models/account_payment.py`,
`odoo-old/addons/account/models/account_journal.py`,
`odoo-old/addons/account/models/account_move.py`,
`odoo-old/addons/l10n_latam_check/tests/test_own_checks.py`,
`odoo-old/addons/l10n_latam_check/tests/test_third_party_checks.py`, and the
tests under `packages/addon-l10n-latam-check/tests/`.
