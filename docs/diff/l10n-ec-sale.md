# Ecuador sale localization

## Scope

`packages/addon-l10n-ec-sale` ports the pure behavior of Odoo 20's
`l10n_ec_sale` addon (manifest dependencies `l10n_ec` and `sale`). The public
entry point is `packages/addon-l10n-ec-sale/index.ts`; the modules under
`lib/` stay private. The addon has no data directory: its Python code is three
model/controller extensions and its only other content is two view files and
translations.

The port covers the SRI payment method mapping and default selection, the
sale-to-invoice SRI payment field mapping, the transaction-based invoice
override decision and the portal payment-method filter. It does not create
ORM fields, recordsets, views or controllers, so no endpoint, rendering or
storage behavior is claimed.

`l10n_ec` itself is not ported in this repository, so the SRI payment model,
document types, RUC/ATS identification helpers and the invoice-side default
remain outside this slice. They belong to `l10n_ec`, not to `l10n_ec_sale`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_ec_sale/` and `addons/l10n_ec/`).

## Method mapping

Status is per item, not general parity. "Ported, verified" means the listed
cases are checked against the Odoo method's behavior by the package tests.

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `payment.method._get_fiscal_country_codes` | `models/payment_method.py:9-10` | `fiscalCountryCodes` | **Ported, verified**: maps one fiscal country code per company and joins with `','`, keeping duplicates; the no-company case is `''`. Odoo would raise on a company without a fiscal country, so the parameter requires strings. |
| `payment.method.fiscal_country_codes` (non-stored Char default) | `models/payment_method.py:20` | `fiscalCountryCodes` | **Ported** as the default value only; the ORM field and its view usage are out of scope. |
| `payment.method._compute_l10n_ec_sri_payment_id` | `models/payment_method.py:22-32` | `sriPaymentXmlidForPaymentMethodCode` | **Ported, verified** for `card` → `l10n_ec.P19`, `bank_transfer` → `l10n_ec.P20`, `bank_account` → `l10n_ec.P21`, and every other/unset code → none. Returns the xmlid; `env.ref(..., raise_if_not_found=False)` resolution to a record id is the caller's job. |
| `sale.order.l10n_ec_sri_payment_id` default | `models/sale_order.py:7-12` plus `l10n_ec/models/l10n_ec_sri_payment.py:11` (`_order = "sequence, id"`) | `firstSriPayment` | **Ported, verified** for the first row by sequence then id, a sequence tie broken by id, no rows, and Odoo's test scenario where a lower-sequence method becomes the default. The caller supplies rows already filtered like `search([])` (active records); `sudo` only bypasses access rules. |
| `sale.order._prepare_invoice` | `models/sale_order.py:14-18` | `prepareInvoiceSriPaymentValues` | **Ported, verified** for an EC fiscal country (value copied, including an empty many2one written as the key with no value) and for other/unset countries (no key). `country_code` is related to `company_id.account_fiscal_country_id.code` (`sale/models/sale_order.py:436-438`). |
| `sale.order._create_invoices` | `models/sale_order.py:20-29` | `invoiceSriPaymentFromTransactions` | **Ported, verified** for one transaction, repeated equal values, empty many2ones dropped by the recordset union, no transactions, and two distinct values (no override). Creating the moves and assigning the many2one stay out of scope; null means "leave unchanged". |
| `L10nECSalePortalAccount._get_payment_values` | `controllers/portal.py:8-18` | `filterPortalPaymentMethods` | **Ported, verified** for an EC fiscal country (methods without an SRI payment method removed, order kept), all methods empty, and another/unset country (the list is returned unchanged). The exact-equality country test is preserved. The controller, `super()` values and rendering are out of scope. |
| views (`payment_method_views.xml`, `sale_order_views.xml`) | `views/` | none | **Out of scope**: views. The `'EC' not in fiscal_country_codes` visibility expression is a substring test on the joined Char, but no view is rendered here. |
| translations | `i18n/` | none | **Out of scope**: i18n. |
| manifest (`depends`, `auto_install`) | `__manifest__.py:4-15` | none | **Out of scope**: the package imports no other addon, so no tier entry in `.dependency-cruiser.cjs` is needed. |
| `l10n_ec` SRI payment model, document types, RUC/ATS identification and invoice defaults | `l10n_ec/models/`, `l10n_ec/tools/` | none | **Out of scope** of this addon and not ported anywhere in this repository: `addon-l10n-ec` does not exist here. |

## Verified versus unknown

Verified by `packages/addon-l10n-ec-sale/tests/` (three files): the three SRI
payment codes and the fallback, the comma join with duplicates, the
sequence/id selection including Odoo's own test scenario, the EC/non-EC
invoice value mapping, the single-distinct transaction override, and the
portal filter with its exact country test.

Unknown or not implemented:

- ORM fields, compute/store wiring, `@api.depends`, multi-record iteration,
  recordset access rules, `sudo()` and company context.
- The actual creation of invoices from sale orders and the assignment back to
  `account.move.l10n_ec_sri_payment_id`.
- The portal controller, its `super()` payment values and the rendered page.
- The views' visibility expression and translations.
- Everything in `l10n_ec` this addon builds on: the SRI payment records and
  their xmlids, the document-type domain, partner identification and the
  invoice-side default payment method.

## Evidence

- `odoo-old/addons/l10n_ec_sale/__manifest__.py`, `__init__.py`,
  `models/payment_method.py`, `models/sale_order.py`,
  `controllers/portal.py`, `tests/test_l10n_ec_account_sale.py`, `views/`,
  `i18n/`
- `odoo-old/addons/l10n_ec/models/l10n_ec_sri_payment.py` (the `_order` used by
  the default search)
- `odoo-old/addons/sale/models/sale_order.py:436-438` (`country_code`
  definition)
- `packages/addon-l10n-ec-sale/tests/sri-payment.test.ts`,
  `tests/sale-order.test.ts`, `tests/portal.test.ts`
