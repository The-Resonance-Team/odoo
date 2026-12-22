# Switzerland Point of Sale localization behavior

`packages/addon-l10n-ch-pos` ports the pure part of Odoo 20's `l10n_ch_pos`
addon (Odoo 20 @ 67611077d3ee). The public entry point is
`packages/addon-l10n-ch-pos/index.ts`; the implementation stays private under
`lib/`. The addon has a single Python method, the `pos.order._get_partner_bank_id`
override, so the port decides the invoice bank partner from plain values
(ids, company country codes and payment-method journal ids). Recordsets, ORM
fields, payments, invoice generation and writes are not ported, so no database
or endpoint behavior is claimed. `point_of_sale` itself is not ported in this
repository: the `super()` answer is an input (`basePartnerBankId`).

The package imports no other package, so it declares no addon tier.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pos.order._get_partner_bank_id` | `l10n_ch_pos/models/pos_order.py:8-14` | `partnerBankId` | **Ported, verified** for a non-Swiss order, a company without a country, a Swiss order with a journal-less (pay-later) method, a Swiss order with a journal-backed method, a Swiss order without payments, mixed payments, an unset base answer, several Swiss orders, a mixed-company recordset and an empty recordset. |
| Swiss order filter | `l10n_ch_pos/models/pos_order.py:10` | `isSwissPosOrder` | **Ported, verified** for `CH`, lowercase `ch`, another country, Liechtenstein and no country. Odoo compares the related `company_id.country_code` string. |
| `has_pay_later` detection | `l10n_ch_pos/models/pos_order.py:12` | `hasPaymentMethodWithoutJournal` | **Ported, verified** for no payment method, one journal-less method, a mix and all journals set. Despite the name, Odoo tests `not pm.journal_id`, not the method type. |
| base `pos.order._get_partner_bank_id` | `point_of_sale/models/pos_order.py:808-835` | `basePartnerBankId` input | **Out of scope**: `point_of_sale` is not ported in this repository; its answer is the input the override filters. |

## Out of scope

- The ORM inheritance registration (`_inherit = "pos.order"`), field
  definitions, access rights and module data loading.
- Payments, invoices and writes: `_prepare_invoice_vals`
  (`point_of_sale/models/pos_order.py:1675`) writes the decided id to
  `partner_bank_id`; only the decision is ported.
- The `l10n_ch` and `point_of_sale` dependencies, `auto_install` and the
  Swiss chart data (`__manifest__.py`).
- Translations (`i18n/`; the addon has no views or assets) and the two
  integration test modules: `tests/test_ch_pos.py` (generic localization
  test) and `tests/test_frontend.py` (browser tour).

## Verified versus unknown

Verified by `packages/addon-l10n-ch-pos/tests/pos-order.test.ts`: every row
marked "verified" above. The pay-later case transcribes
`tests/test_frontend.py:19-67`, where a Swiss company, a pay-later customer
account payment method and a Swiss company bank leave that bank on the
invoice.

Unknown or not implemented:

- The base bank selection of `point_of_sale` (refund, payment journal and
  company fallbacks); the port takes its answer.
- Multi-record iteration beyond the documented quirk: Odoo filters the
  recordset but returns one value, so a mixed-company recordset shares one
  decision.
- Whether a future Point of Sale port would preserve the patch order with
  other localizations.

Evidence: `odoo-old/addons/l10n_ch_pos/models/pos_order.py`,
`odoo-old/addons/l10n_ch_pos/tests/test_frontend.py`,
`odoo-old/addons/l10n_ch_pos/tests/test_ch_pos.py`,
`odoo-old/addons/point_of_sale/models/pos_order.py`, and the tests under
`packages/addon-l10n-ch-pos/tests/`.
