# Account payment addon

## Scope

Odoo 20 `account_payment` connects the payment providers to accounting: it
extends `account.payment`, `account.move`, `account.journal`,
`payment.provider`, `payment.transaction`, the payment-method models and the
payment register, refund and link wizards with tokens, transactions, journals,
partner banks and payment differences.

The rewrite adds `packages/addon-account-payment`: one root entry point,
`packages/addon-account-payment/index.ts`, with `lib/` private. Tests import
only that root file. It declares tier 4 in `.dependency-cruiser.cjs`, above
`addon-account` (tier 3), whose payment types it reuses, and it depends on
`@odoo/pkg-currency` for currency rounding and comparison.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. `addons/account_payment/` unless stated otherwise;
`addons/account/wizard/account_payment_register.py` is the register base that
`account_payment` extends, so its pure decisions are included here.

"Ported" means the pure body is in `addon-account-payment` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. "Gap" is behavior that needs the ORM, a search or unported upstream
data. "Out of scope" is intentionally left to another layer.

## Method mapping

### `account.payment.method` (`models/account_payment_method.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_payment_method_information` | `10-20` | `mergePaymentMethodInformation` | **Ported**: every provider code except `none` and `custom` becomes `{mode: 'electronic', type: ['bank']}`, overriding base entries. Evidence: `tests/payment-method.test.ts`. |

### `account.payment.method.line` (`models/account_payment_method_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_name` | `19-24` | `computePaymentMethodLineName` | **Ported**: after the base compute, an empty name takes the provider name. Evidence: `tests/payment-method.test.ts`. |
| `_compute_payment_provider_id` | `26-58` | `computePaymentProviderId` | **Ported** for the decision: with a company, method, no provider, provider management and an electronic mode, the first candidate provider not already protected by the journal's electronic lines is selected; otherwise the field is unchanged. Gap: Odoo iterates a Python `set`, whose order is unspecified, so the caller supplies the candidate order; the searches are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `_unlink_except_installed_payment_provider` | `61-72` | `checkPaymentMethodLineUnlink` | **Ported** for the decision: any linked provider not in `to remove` blocks the unlink and is listed. The caller raises the `UserError`. Evidence: `tests/payment-method.test.ts`. |
| `action_open_provider_form` | `75-84` | none | **Out of scope**: window action and views. |

### `account.payment` (`models/account_payment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`payment_transaction_id`, `payment_token_id`, `amount_available_for_refund`, `suitable_payment_token_ids`, `use_electronic_payment_method`, `source_payment_id`, `refunds_count`) | `19-46` | none | **Gap**: storage and relations belong to the database schema and the payment module's models. |
| `_compute_amount_available_for_refund` | `50-71` | `computeAmountAvailableForRefund` | **Ported**: only a transaction-created, non-refund payment whose provider and method support refunds has an amount: payment amount minus the absolute sum of confirmed refund payments. Mirrors `test_no_amount_available_for_refund_when_no_tx`, `..._when_not_supported`, full/partial/fully refunded, and pending refunds not reducing. Evidence: `tests/payment-refund.test.ts`. |
| `_compute_suitable_payment_token_ids` | `73-84` | `computePaymentSuitableTokenSearch` | **Ported** for the decision: an electronic method searches the company's non-manual-capture tokens for the commercial partner and provider; otherwise the field is cleared. The search itself is the caller's. Evidence: `tests/payment-token.test.ts`. |
| `_compute_use_electronic_payment_method` | `86-92` | `computeUseElectronicPaymentMethod` | **Ported**: the method code is one of the provider codes. Evidence: `tests/payment-token.test.ts`. |
| `_compute_refunds_count` | `94-105` | `computeRefundsCount` | **Ported**: per source payment, only transactions with operation `refund` are counted. Mirrors `test_refunds_count`. Evidence: `tests/payment-refund.test.ts`. |
| `_compute_transaction_uuid` | `107-114` | `computeTransactionUuid` | **Ported**: a linked transaction's provider reference overrides the base uuid. Evidence: `tests/payment-transaction.test.ts`. |
| `_onchange_set_payment_token_id` | `116-130` | `computeOnchangePaymentTokenId` | **Ported** for the decision: without an electronic code, commercial partner or journal the token is cleared, else the first searched token is kept. Gap: the search. Evidence: `tests/payment-token.test.ts`. |
| `action_post` | `132-146` | none | **Out of scope**: posting and transaction creation/charging are ORM side effects. |
| `action_refund_wizard` | `148-156` | none | **Out of scope**: window action. |
| `action_view_refunds` | `158-176` | none | **Out of scope**: window action and search. |
| `_create_payment_transaction` | `178-194` | `checkPaymentTransaction` | **Ported** for the check: the first payment with an existing transaction reference or without a token is reported (Odoo raises a `ValidationError`). Gap: creating the transaction and linking it. Evidence: `tests/payment-transaction.test.ts`. |
| `_prepare_payment_transaction_vals` | `196-214` | `preparePaymentTransactionValues` | **Ported** for the values: offline transaction on the token's provider and method, amount, currency, partner, memo reference, payment, and invoice ids only from an `account.move` context; extra values override. Gap: `payment.transaction._compute_reference` and the X2M command construction. Evidence: `tests/payment-transaction.test.ts`. |
| `_get_payment_refund_wizard_values` | `216-223` | `computeRefundWizardValues` | **Ported**: transaction, payment amount and available amount. Evidence: `tests/payment-refund.test.ts`. |

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_unlink_except_linked_to_payment_provider` | `10-21` | `checkJournalUnlink` | **Ported** for the decision: a journal linked to a provider is blocked unless the context forces the delete; the caller raises the `UserError` with the provider names. Evidence: `tests/account-journal.test.ts`. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`transaction_ids`, `authorized_transaction_ids`, `transaction_count`, `amount_paid`) | `19-28` | none | **Gap**: storage and the relation table belong to the schema. |
| `_compute_authorized_transaction_ids` | `30-35` | `computeAuthorizedTransactionIds` | **Ported**: only `authorized` transactions. Evidence: `tests/account-move-payment.test.ts`. |
| `_compute_transaction_count` | `37-40` | `computeTransactionCount` | **Ported**: the number of linked transactions. Evidence: `tests/account-move-payment.test.ts`. |
| `_compute_amount_paid` | `42-51` | `computeAmountPaid` | **Ported**: the sum of `authorized` and `done` transaction amounts. Evidence: `tests/account-move-payment.test.ts`. |
| `_has_to_be_paid` | `53-70` | `hasToBePaid` | **Ported**: feature enabled, posted outgoing invoice in a payable state with a non-zero residual and a total, and no pending/authorized transaction on a real provider. Python truthiness of the residual is preserved. Evidence: `tests/account-move-payment.test.ts`. |
| `_get_online_payment_error` | `72-97` | `getOnlinePaymentErrorCodes` | **Ported**: returns the reason codes in Odoo order (feature off; transactions or nothing to pay; not posted; already paid; not an outgoing invoice; pending transactions), joined by newlines in Odoo's message. Evidence: `tests/account-move-payment.test.ts`. |
| `get_portal_last_transaction` | `99-102` | none | **Out of scope**: search with `active_test` and sudo. |
| `payment_action_capture` | `104-110` | none | **Out of scope**: access check and transaction action. |
| `payment_action_void` | `112-117` | none | **Out of scope**: access check and transaction action. |
| `action_view_payment_transactions` | `119-129` | none | **Out of scope**: window action. |
| `_get_default_payment_link_values` | `131-163` | `computeDefaultPaymentLinkValues` | **Ported** for the mapping: next/overdue open installments with type, number, unsigned residual and formatted maturity; the EPD branch moves the amount due and adds the discount information; the amount is always the next amount to pay. Mirrors `test_generate_payment_link_with_no_invoice_line`. Gap: `_get_invoice_next_payment_values` and `format_date` (a formatter is injected). Evidence: `tests/account-move-payment.test.ts`. |
| `_generate_portal_payment_qr` | `165-169` | none | **Out of scope**: barcode/QR generation. |
| `_get_portal_payment_link` | `171-175` | none | **Out of scope**: creates the link wizard. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `journal_id`, `available_pricelist_ids` fields | `19-35` | none | **Gap**: storage and inverse wiring. |
| `_ensure_payment_method_line` | `37-89` | `planEnsurePaymentMethodLine` | **Ported** as a plan: no-op for a new provider or without a default method; unlink when the journal is cleared; claim and update the provider line, else a same-code line; else create with the outstanding account (inherited from the same-code line when present) and the 'Online SEPA' name for SEPA direct debit. Gap: the searches, create, write and unlink. Evidence: `tests/payment-provider.test.ts`. |
| `_get_payment_method_outstanding_account_id` | `91-100` | `computePaymentMethodOutstandingAccountId` | **Ported** for the decision: `custom` has none; inbound uses the chart debit account, others the credit account; the company transfer account is the fallback. Gap: the chart-template lookup. Evidence: `tests/payment-provider.test.ts`. |
| `_compute_journal_id` | `102-116` | none | **Gap**: needs the method-line and journal searches; `_get_journal_domain` is ported. |
| `_get_journal_domain` | `118-119` | `getPaymentProviderJournalDomain` | **Ported**: `[('company_id', '=', company), ('type', '=', 'bank')]`. Evidence: `tests/payment-provider.test.ts`. |
| `_inverse_journal_id` | `121-123` | `planEnsurePaymentMethodLine` | **Ported** through the plan; the loop over providers is the caller's. |
| `_get_provider_payment_method` | `125-129` | none | **Gap**: a search. |
| `_find_available_providers` | `131-157` | `filterProvidersByPricelist` | **Ported** for the pricelist filter: with a partner pricelist, providers with a non-empty allowed list must include it; empty lists allow all. Gap: the availability report entries. Mirrors `test_provider_not_available_for_unavailable_pricelists`. Evidence: `tests/payment-provider.test.ts`. |
| `_setup_provider`, `_setup_payment_method`, `_check_existing_payment`, `_remove_provider` | `159-187` | none | **Gap**: ORM creates, searches, unlinks and the module-uninstall guard. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`payment_id`, `invoice_ids`, `invoices_count`) | `13-18` | none | **Gap**: storage and the relation table. |
| `_compute_invoices_count` | `20-32` | none | **Gap**: a SQL group-by over the relation table; the count itself is trivial. |
| `action_view_invoices` | `39-64` | none | **Out of scope**: window action. |
| `_compute_reference_prefix` | `68-94` | `computeReferencePrefix` | **Ported**: when the invoice commands resolve to existing invoices, their non-empty names joined by the separator, overridden by a next-installment name; else the base prefix. The X2M command conversion is modeled for `link` and `set` commands. Evidence: `tests/payment-transaction.test.ts`. |
| `_get_line_items` | `96-116` | none | **Gap**: needs product display names and invoice lines. |
| `_post_process` | `120-155` | `computePaymentMemoUpdate` | **Ported** for the memo decision: a provider reference missing from the memo updates it to `"<tx reference> - <provider reference>"` and renames the lines to `"<method line name>: <reference>"`. Mirrors `test_post_process_existing_payment_provider_reference`. The rest (posting invoices, creating payments, logging, cancelling) is **out of scope** ORM work. Evidence: `tests/payment-transaction.test.ts`. |
| `_should_create_payment` | `159-175` | `shouldCreatePayment` | **Ported**: no existing payment, not a validation, and no done/cancelled child transaction. Mirrors `test_no_payment_for_validations` and `test_payments_for_source_tx_with_children`. Evidence: `tests/payment-transaction.test.ts`. |
| `_create_payment` | `177-255` | `prepareTransactionPaymentValues` | **Ported** for the payment values: absolute amount, inbound when positive else outbound, commercial partner as customer, journal, company, method line, token, transaction, memo, empty writeoff values and invoices. Gap: destination account from payment-term lines, early-payment-discount counterpart values and reconciliation. Evidence: `tests/payment-transaction.test.ts`. |
| `_log_message_on_linked_documents` | `257-280` | none | **Out of scope**: chatter posts. |
| `_get_invoices_to_notify` | `282-284` | none | **Out of scope**: accessor. |

### `account.payment.register` extension (`wizards/account_payment_register.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `payment_token_id`, `suitable_payment_token_ids`, `use_electronic_payment_method` fields | `9-31` | none | **Gap**: storage and compute wiring. |
| `_compute_suitable_payment_token_ids` | `34-56` | `computeRegisterSuitableTokenSearch` | **Ported** for the decision: an editable wizard, electronic method and non-manual provider search the company tokens for the commercial partner plus the single batch move partner, and the provider; otherwise clear. Mirrors `test_payment_token_for_invoice_partner_is_available`. Evidence: `tests/payment-token.test.ts`. |
| `_compute_use_electronic_payment_method` | `58-64` | `computeUseElectronicPaymentMethod` | **Ported**: the method code is a provider code. Evidence: `tests/payment-token.test.ts`. |
| `_compute_payment_token_id` | `66-79` | `computeRegisterPaymentTokenId` | **Ported**: a non-provider line clears the token; a still-suitable token is kept; else the first suitable token. Evidence: `tests/payment-token.test.ts`. |
| `_create_payment_vals_from_wizard` | `82-88` | none | **Gap**: ORM create values; the token id assignment is trivial. |

### `payment.link.wizard` (`wizards/payment_link_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`invoice_amount_due`, `open_installments`, ...) | `9-27` | none | **Gap**: storage and HTML computes. |
| `_compute_warning_message` | `29-33` | none | **Gap**: config parameter lookup. |
| `_compute_open_installments_preview` | `35-53` | none | **Out of scope**: HTML rendering and translation. |
| `_compute_epd_info` | `55-61` | none | **Gap**: one message decision; not ported in this slice. |
| `_compute_display_open_installments` | `63-68` | none | **Gap**: `len(installments) > 1` assignment. |
| `_prepare_url`, `_prepare_query_params`, `_prepare_access_token`, `_prepare_anchor` | `70-104` | none | **Out of scope**: portal URLs, query parameters and access tokens. |

### `payment.refund.wizard` (`wizards/payment_refund_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `10-36` | none | **Gap**: storage and related fields. |
| `_check_amount_to_refund_within_boundaries` | `38-45` | `checkRefundAmount` | **Ported** for the check: strictly positive and at most the available amount; the failure carries the maximum so the caller renders Odoo's `ValidationError`. Evidence: `tests/payment-refund.test.ts`. |
| `_compute_refunded_amount` | `47-50` | `computeRefundedAmount` | **Ported**: payment amount minus the available amount. Evidence: `tests/payment-refund.test.ts`. |
| `_compute_amount_to_refund` | `52-55` | `computeDefaultAmountToRefund` | **Ported**: defaults to the available amount. Evidence: `tests/payment-refund.test.ts`. |
| `_compute_support_refund` | `58-70` | `computeSupportRefund` | **Ported**: the primary method's support replaces the method's; `none` wins, then `full_only`, else partial. Evidence: `tests/payment-refund.test.ts`. |
| `_compute_has_pending_refund` | `72-80` | `computeHasPendingRefund` | **Ported** for the decision (`count > 0`); the count search is the caller's. Evidence: `tests/payment-refund.test.ts`. |
| `action_refund` | `82-84` | none | **Out of scope**: transaction refund action. |

### Settings, controllers, data, views, security

| Odoo 20 element | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.config.settings.pay_invoices_online` | `wizards/res_config_settings.py:7-10` | none | **Out of scope**: config-parameter storage. |
| Payment and portal controllers | `controllers/payment.py`, `controllers/portal.py` | none | **Out of scope**: HTTP routes. |
| Data, views, templates and security | `data/`, `views/`, `security/` | none | **Out of scope**: XML and UI. |

### Base `account.payment.register` (`addons/account/wizard/account_payment_register.py`)

These pure decisions are included because `account_payment` extends this
wizard; the package cites the base file for them.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_batch_journal` | `220-260` | `selectBatchJournal` | **Ported**: preference order currency+bank, bank, currency, any among available journals. Gap: the searches. Evidence: `tests/payment-register.test.ts`. |
| `_get_batch_available_partner_banks` | `261-272` | `computeAvailablePartnerBankIds` | **Ported**: inbound the journal bank account, outbound the partner banks of the company or shared. Evidence: `tests/partner-bank.test.ts`. |
| `_get_wizard_values_from_batch` | `294-319` | `computeRegisterWizardValues` | **Ported**: absolute residual sums; the currency amount is reused when the payment currency is the company currency. Gap: choosing the shallowest company. Evidence: `tests/payment-register.test.ts`. |
| `_from_sibling_companies` | `321-327` | `isFromSiblingCompanies` | **Ported**: several companies without their root among them. Evidence: `tests/payment-register.test.ts`. |
| `_compute_show_payment_difference` | `330-339` | `computeShowPaymentDifference` | **Ported**: non-zero difference, no EPD, editable, group state and payment account. Evidence: `tests/payment-register.test.ts`. |
| `_compute_batches` | `341-408` | none | **Gap**: needs move lines, partner banks and recordset merging. |
| `_compute_trust_values` | `417-446` | `checkPartnerBankTrust` | **Ported** for the validation: missing accounts report partners, accounts that do not allow outgoing payments are untrusted and counted per batch or per line. Gap: the account searches. Evidence: `tests/partner-bank.test.ts`. |
| `_compute_from_lines` | `448-476` | none | **Gap**: needs batches. |
| `_compute_can_group_payments` | `477-491` | none | **Gap**: needs batches and moves. |
| `_compute_communication` | `493-503` | `computeRegisterCommunication` | **Ported**: one move label, sorted unique outbound labels, else the batch communication. Gap: the company sequence. Evidence: `tests/payment-register.test.ts`. |
| `_compute_group_payment` | `505-512` | `computeRegisterGroupPayment` | **Ported**: editable and single-move first batch. Evidence: `tests/payment-register.test.ts`. |
| `_compute_currency_id` | `514-519` | `computeRegisterCurrencyId` | **Ported**: journal currency, source currency, shared move currency or company currency. Evidence: `tests/payment-register.test.ts`. |
| `_compute_available_journal_ids` | `521-527` | none | **Gap**: journal searches. |
| `_compute_journal_id` | `529-545` | `computeRegisterJournalId` | **Ported** for the decision: keep an available journal, else the single preferred journal, else the batch journal (editable) or the first company journal. Evidence: `tests/payment-register.test.ts`. |
| `_compute_available_partner_bank_ids` | `547-554` | `computeAvailablePartnerBankIds` | **Ported**: editable uses the batch banks, otherwise None. Evidence: `tests/partner-bank.test.ts`. |
| `_compute_partner_bank_id` | `556-567` | `computePartnerBankId` | **Ported**: keep the batch bank when available, else the first; None when not editable. Evidence: `tests/partner-bank.test.ts`. |
| `_compute_payment_method_line_id` | `583-602` | `computeRegisterPaymentMethodLineId` | **Ported**: keep an available line, else the single preferred line, else the first line's origin. Evidence: `tests/payment-register.test.ts`. |
| `_compute_show_require_partner_bank` | `604-613` | `computeShowRequirePartnerBank` | **Ported**: cash never shows; otherwise show for methods using a bank account, require for methods needing one. Evidence: `tests/partner-bank.test.ts`. |
| `_convert_to_wizard_currency` | `631-660` | `convertToWizardCurrency` | **Ported**: per-currency totals then the four conversion branches. Gap: the currency conversion is injected, and the installment data is the caller's. Evidence: `tests/payment-amounts.test.ts`. |
| `_get_total_amounts_to_pay` | `662-735` | `getTotalAmountsToPay` | **Ported** for the classification: EPD, overdue, before-date, first and later next installments, and the first-mode precedence. Gap: `_get_installments_data`, the next payment date and the line sorting (installments are supplied per move in order). Evidence: `tests/payment-amounts.test.ts`. |
| `_onchange_amount` | `737-752` | `computeOnchangeCustomAmount` | **Ported**: a custom amount when the amount differs from every total, else clear. Evidence: `tests/payment-register-amounts.test.ts`. |
| `_onchange_currency_id` | `754-765` | `computeOnchangeCurrencyAmount` | **Ported**: a custom amount is converted into the new currency. Evidence: `tests/payment-register-amounts.test.ts`. |
| `_onchange_payment_date` | `767-772` | `computeOnchangePaymentDateAmount` | **Ported**: restores the amount from the custom amount without conversion. Evidence: `tests/payment-register-amounts.test.ts`. |
| `_compute_amount` | `774-784` | `computeRegisterAmount` | **Ported**: kept without inputs or with a custom amount; the EPD amount, else the default minus unreconciled paid, floored at zero. Evidence: `tests/payment-register-amounts.test.ts`. |
| `_compute_installments_mode` | `786-798` | `computeInstallmentsMode` | **Ported**: full on the full amount, the computed mode on the default amount, else full; uses the currency rounding. Evidence: `tests/payment-register-amounts.test.ts`. |
| `_compute_installments_switch_values` | `800-853` | none | **Out of scope**: HTML rendering. |
| `_compute_early_payment_discount_mode` | `855-868` | `computeEarlyPaymentDiscountMode` | **Ported**: a discount applies and the amount matches the default or full amount. Evidence: `tests/payment-register-amounts.test.ts`. |
| `_compute_payment_difference` | `870-882` | `computePaymentDifference` | **Ported**: 0 without a date; full mode uses the full difference, every other mode the default one. Evidence: `tests/payment-register.test.ts`. |
| `_compute_writeoff_is_exchange_account` | `884-896` | `computeWriteoffIsExchangeAccount` | **Ported**: editable, reconciling, currency differs from the source, and the account is the expense or income exchange account. Evidence: `tests/payment-register.test.ts`. |
| `_compute_payment_difference_handling` | `898-904` | `computePaymentDifferenceHandling` | **Ported**: reconcile in EPD mode, open otherwise, none when not editable. Evidence: `tests/payment-register.test.ts`. |
| `_compute_hide_writeoff_section` | `906-909` | none | **Gap**: a one-line assignment of the EPD mode. |
| `_compute_qr_code` | `911-934` | none | **Out of scope**: QR/barcode generation. |
| `_compute_duplicate_moves` | `936-942` | none | **Out of scope**: duplicate payment search. |
| `_compute_is_register_payment_on_draft` | `944-947` | none | **Gap**: a trivial `any` over line states. |
| `_compute_unreconciled_paid_amount` | `949-967` | none | **Gap**: search and currency conversion. |
| `_compute_exchange_rate` | `969-981` | none | **Gap**: currency rate rows; `pkg-currency` provides the selection. |
| `_fetch_duplicate_reference` | `983-1002` | none | **Out of scope**: duplicate search. |
| `default_get` | `1004-1062` | none | **Gap**: context-to-lines defaults and the validation guards. |
| `_get_payment_display_partner` | `1064-1069` | none | **Out of scope**: display helper. |
| `_create_payment_vals_from_wizard`, `_create_payment_vals_from_batch`, `_init_payments`, `_post_payments`, `_reconcile_payments`, `_create_payments`, `action_create_payments` | `1071-1412` | none | **Out of scope**: ORM creates, writes, posting and reconciliation. |
| `_get_next_payment_date_in_context` | `1381-1386` | none | **Gap**: context parsing. |
| `_get_batch_account` | `1414-1421` | none | **Gap**: partner bank selection. |
| `action_open_untrusted_bank_accounts`, `action_open_missing_account_partners` | `1423-1460` | none | **Out of scope**: window actions. |

## Unknowns

- Odoo selects a provider with `next(iter(set))` in
  `_compute_payment_provider_id`; Python set order is unspecified, so the port
  takes the caller's candidate order instead of claiming one.
- The translated `ValidationError`/`UserError` texts are returned as message
  descriptors (reason codes, maximum amounts, provider names); the English
  wording is quoted in the doc comments and the caller renders it.
- `format_date` depends on the environment language; `computeDefaultPaymentLinkValues`
  takes a formatter and otherwise returns the raw date.
- Currency rounding and comparison are `@odoo/pkg-currency`'s, matching
  `res.currency.compare_amounts` / `is_zero`.

## Evidence

Package tests: `bun test` in `packages/addon-account-payment` (11 files, 123 tests).
Type check: `bun check` in the package. Lint and formatting: `bun lint` and
`bun fmt --check` scoped to the package from the repo root. Boundaries:
`bunx depcruise packages/addon-account-payment`.
