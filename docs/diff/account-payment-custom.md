# Account payment custom

## Scope

Odoo 20 `account_payment_custom` is the bridge between `payment_custom` and
`account_payment`. Its Python is small: `models/account_bank_statement_line.py`
(61 lines, the wire transfer auto-confirm cron), `models/payment_provider.py`
(76, provider code, cron toggle and invoice availability),
`models/account_payment_method.py` (13, the `wire_transfer` method),
`models/payment_transaction.py` (13, no payment for Pay on Invoice),
`controllers/portal.py` (10, the `is_invoice` flag) and `const.py` (9, the
report reason). The rest of the addon is two data XML files, tests, translations
and the manifest.

The rewrite lives in `packages/addon-account-payment-custom`: one root entry
point, `index.ts`, with `lib/` private (bank statement matching, payment
method, payment provider, payment transaction, portal, constants). Tests import
only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_payment_custom/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-account-payment-custom` and
unit-tested from the source; it does not mean the ORM reads, searches, writes
or the cron around it are ported. "Ported, verified" additionally means the
expectation of a cited Odoo test is translated into the pure layer and asserted
in this package's tests.

Dependency tier: Tier 4. In Odoo this addon depends on `account_payment` and
`payment_custom`, and `account_payment` sits on `account` (Tier 3 in the
rewrite). The package itself imports only `@odoo/pkg-currency`
(`compare_amounts`).

## Method mapping

### `account.bank.statement.line` (`models/account_bank_statement_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `create` | `11-21` | none | **Out of scope**: ORM create, `env.ref` and the cron `_trigger` side effect. |
| `_cron_confirm_wire_transfer_transactions` | `23-61` | `matchWireTransferTransactions`, `statementLineMatchesTransaction`, `partnerMatches` | **Ported, verified**: pending wire transfer transactions are matched to statement lines of the same company and reference, with the partner condition (commercial partner id, or the free-text `partner_name` when the line has no partner), the same currency and `compare_amounts` equal; each matching transaction is the one Odoo would `_record` as done. Evidence: `tests/bank-statement-matching.test.ts`; Odoo `test_matching_statement_line_confirms_wire_transfer_transaction` (`tests/test_account_bank_statement_line.py:12-24`) and `test_non_matching_statement_line_does_not_confirm_wire_transfer_transaction` (:26-37). The `_read_group`, `search`, `grouped` and `_record` are the caller's. |

### `account.payment.method` and `payment.provider`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_payment_method_information` | `models/account_payment_method.py:9-13` | `getPaymentMethodInformation`, `WIRE_TRANSFER_PAYMENT_METHOD` | **Ported**: adds `wire_transfer` with mode `unique` and type `bank` to the base map. Evidence: `tests/payment-method.test.ts`; Odoo `test_wire_transfer_accounting_configuration` (`tests/test_payment_provider.py:20-24`) asserts the resulting journal method line, whose creation is storage and the caller's. |
| `create` | `models/payment_provider.py:14-20` | `hasWireTransferProvider` | **Ported**: the toggle happens when any created provider is a wire transfer one. The ORM create and the cron write are the caller's. Evidence: `tests/payment-provider.test.ts`. |
| `_toggle_confirm_wire_transfer_transactions_cron` | `22-37` | `computeWireTransferCronActive` | **Ported, verified**: the cron's active value is whether a wire transfer provider exists; a missing cron record leaves it untouched (null). Evidence: `tests/payment-provider.test.ts`; Odoo `test_installing_provider_activates_auto_confirm_cron` (:26-30) and `test_uninstalling_provider_deactivates_auto_confirm_cron` (:32-36). `env.ref`, `search_count` and the cron write are the caller's. |
| `_setup_provider` | `41-46` | `shouldToggleWireTransferCron`, `computeWireTransferCronActive` | **Ported, verified**: toggling happens only for `custom_mode == "wire_transfer"`, then the provider check decides the value. Evidence: Odoo `test_installing_provider_activates_auto_confirm_cron` (:26-30); `tests/payment-provider.test.ts`. |
| `_remove_provider` | `48-53` | `shouldToggleWireTransferCron`, `computeWireTransferCronActive` | **Ported, verified**: same toggle on removal. Evidence: Odoo `test_uninstalling_provider_deactivates_auto_confirm_cron` (:32-36); `tests/payment-provider.test.ts`. |
| `_get_code` | `55-60` | `getProviderCode` | **Ported**: a `custom` provider with mode `wire_transfer` returns the mode as code, else the base code. The base `_get_code` is an input. Evidence: `tests/payment-provider.test.ts`; no Odoo unit test. |
| `_find_available_providers` | `62-76` | `filterAvailableProviders` | **Ported, verified**: for an invoice, `pay_on_invoice` providers are removed and reported unavailable with the invoice reason; other calls keep the list. Evidence: `tests/payment-provider.test.ts`; Odoo `test_pay_on_invoice_provider_not_available_for_invoices` (:38-45) and `test_pay_on_invoice_provider_available_for_sales_orders` (:47-50). The super() search and `add_to_report`'s report dict are the caller's. |

### `payment.transaction` and the portal controller

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_should_create_payment` | `models/payment_transaction.py:11-13` | `shouldCreatePayment` | **Ported**: the base decision AND the method is not `pay_on_invoice`. The `account_payment` base decision is an input. Evidence: `tests/payment-transaction.test.ts`; no Odoo unit test in this addon. |
| `_get_common_page_view_values` | `controllers/portal.py:8-10` | `withInvoiceFlag` | **Ported, verified**: `is_invoice=True` is injected into the page values passed on to `account_payment`. Evidence: `tests/portal.test.ts`; Odoo `test_get_common_page_view_values_called_with_is_invoice_from_invoice_page` (`tests/test_portal.py:21-30`) and `..._from_overdue_invoices_page` (:32-39). Routing, request and the base page values are the caller's. |

### Constants and data

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `REPORT_REASONS_MAPPING` | `const.py:7-9` | `REPORT_REASONS_MAPPING` | **Ported**: the English reason for `unavailable_for_invoices`; the `LazyTranslate` wrapper is not ported. Evidence: asserted through `filterAvailableProviders` in `tests/payment-provider.test.ts`. |
| payment method and cron records | `data/account_payment_method.xml`, `data/ir_cron.xml` | none | **Out of scope**: stored data (`ir.cron`, the inbound `wire_transfer` method). |
| manifest, tests common, translations | `__manifest__.py`, `tests/common.py`, `i18n/` | none | **Out of scope**: module metadata, ORM test fixtures and translations. |

## Gaps

- `payment`, `payment_custom` and `account_payment` have no rewrite
  package in this repo yet, so every `super()` behavior is an input: the base
  provider code, the base `_should_create_payment`, the base available
  providers, the availability report structure and the portal base page
  values are not ported.
- Storage and side effects: the `ir.cron` record and its `_trigger`, the
  `account.payment.method` data record and the journal payment method lines,
  and the provider/cron writes.
- ORM operations inside the cron: `_read_group`, `search`, `grouped` and
  `tx._record`.
- The portal controller: routing, request handling and the invoice/overdue
  page callers.
- `LazyTranslate` and the translation files.

## Unknown

- No differential run against Odoo. The amount comparison relies on
  `@odoo/pkg-currency` `compareCurrencyAmounts` being Odoo's
  `float_compare` at the currency rounding.
- Odoo `False` is modeled as `null`. For Char fields a stored empty string is
  not `False` in Python, and it stays distinct from `null` here, but the
  actual stored values of `partner_name` and `payment_ref` are not examined.
- The portal's duplicate-keyword case is not modeled: Odoo raises
  `TypeError` when `kwargs` already holds `is_invoice`; `withInvoiceFlag`
  overwrites it.
- Equating `search_count(..., limit=1)` with `providers.some(...)` assumes
  the caller passes the full provider list.

## Intentional differences

- Odoo mutates the payment method map and the availability report; the port
  returns new maps and an entry list for the caller to merge or drop.
- Ids are `bigint`; Odoo recordset emptiness is `null`.
- Messages and reasons are returned in English, untranslated.
