# Spain eCommerce behavior

`packages/addon-l10n-es-website-sale` ports the pure part of Odoo 20's
`l10n_es_website_sale` addon. The public entry point is
`packages/addon-l10n-es-website-sale/index.ts`; `lib/limits.ts`,
`lib/partner-address.ts`, `lib/sale-order.ts`, `lib/website.ts`,
`lib/chart-template.ts` and `lib/simplified-journal.ts` stay private.
The package takes plain values (country code, amount totals, the
`l10n_es_simplified_invoice_limit` number, journal ids) and returns the
decision or payload Odoo would produce. Recordsets, ORM fields, database
searches, views and translations are not ported, so no database or endpoint
behavior is claimed.

The limit itself is `res.company.l10n_es_simplified_invoice_limit`, a field
owned by `l10n_es` (`l10n_es/models/res_company.py:9-13`, default 400), not by
this addon; it enters as an input.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.chart.template._get_simplified_journal` | `l10n_es_website_sale/models/account_chart_template.py:9-32` | `esSimplifiedJournalTemplateValues` | **Ported, verified** for the Sales journal default account, a missing Sales journal falling back to the company income account, a Sales journal with no default account (no fallback), and no account at all. The `@template(model='account.journal')` registration, `self.ref` and `self.env.company` resolution are ORM work; `self.env._` is not ported, so the English source name is returned. |
| `res.config.settings.simplified_invoice_journal_id` | `models/res_config_settings.py:4-12` | — | **Out of scope**: an ORM related field (`website_id.simplified_invoice_journal_id`, `readonly=False`) with no behavior of its own. |
| `res.partner._get_mandatory_billing_address_fields` | `models/res_partner.py:8-39` | `esMandatoryBillingAddressFields`, `esIsWithinSimplifiedInvoiceLimit` | **Ported, verified** for an order below, above and exactly at the limit, a missing order, a zero-total order, a non-Spanish company, a billing country other than Spain, and input-set immutability. The `website_sale` base method is not part of this addon: the caller passes the base result in. |
| `sale.order._compute_journal_id` | `models/sale_order.py:8-14` | `esJournalComputePlan`, `esIsBelowSimplifiedInvoiceLimit` | **Ported, verified** for a website order below the limit, above the limit, exactly at the limit, an order without a website, an order that already has a journal and a zero total. The recordset filter and the `journal_id = website.simplified_invoice_journal_id` assignment are ORM work; the caller reads the website journal. |
| `website.simplified_invoice_journal_id` (field) | `models/website.py:7-16` | `SIMPLIFIED_INVOICE_JOURNAL_LABEL`, `SIMPLIFIED_INVOICE_JOURNAL_HELP`, `SIMPLIFIED_INVOICE_JOURNAL_FIELD_DOMAIN` | **Partially ported**: the label, help text and `domain="[('type', '=', 'sale')]"` are pure values. The `Many2one` definition, `compute`/`store`/`readonly` wiring and `check_company` constraint are ORM concerns and are not ported. |
| `website._compute_simplified_invoice_journal_id` | `models/website.py:18-29` | `esSimplifiedInvoiceJournalSearchDomain`, `esSelectSimplifiedInvoiceJournal` | **Ported, verified** for the search domain (company `in [id, False]`, type `sale`, code `SINV`) and the chart-ref-first selection with its search fallback. The `sudo()` search, `with_company` context and the actual journal record are not ported. |
| `TestSimplifiedInvoice` | `tests/test_simplified_invoice.py:55-124` | `tests/partner-address.test.ts`, `tests/sale-order.test.ts` | **Ported behaviorally**: the three Odoo cases (website below the limit, website above the limit, backend order below the limit) are re-expressed as the pure VAT and journal decisions. Invoice creation, taxes and the `l10n_es_invoice_type` assertions (`F2`/`R5`/`F1`) belong to `l10n_es`'s `_compute_l10n_es_invoice_type` and are out of scope. |
| `views/res_config_settings_views.xml` | entire file | — | **Out of scope**: a UI view inheritance. |
| `i18n/es.po`, `i18n/l10n_es_website_sale.pot` | `i18n/` | — | **Out of scope**: translations. |
| `__manifest__.py` | `__manifest__.py` | `package.json` | **Out of scope**: Odoo module loading metadata (`depends`, `data`). |

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-es-website-sale/tests/`:

- The two limit comparisons and their deliberate boundary difference: the
  journal selection is strict (`amount_total < limit`, sale_order.py:12)
  while checkout VAT is at-or-below (`amount_total <= limit`,
  res_partner.py:34). At exactly 400 with a 400 limit, VAT may be omitted but
  the simplified journal is not selected.
- Checkout VAT: discarded below the limit regardless of the billing country,
  added above it, added when no order is forwarded, kept for non-Spanish
  companies, and the input set is not mutated.
- Journal compute plan: assign for a website order without a journal below
  the limit, skip the base compute for such an order at or above it, and run
  the base compute for backend orders or orders that already have a journal.
- Website journal: field domain, company-scoped `SINV` search domain and the
  chart-template-ref-over-search selection.
- Chart-template journal values: sale journal default account, company income
  fallback, no fallback when the Sales journal exists without an account, and
  omission of `default_account_id` when there is no account.

Unknown or not implemented:

- ORM fields, computed/stored wiring, `sudo()`, company context, recordset
  iteration, access rules and translations.
- The `website_sale` base address rules and base `_compute_journal_id`; only
  the inputs and outputs of this addon's override are modelled.
- Invoice creation and the `l10n_es` invoice type/tax behavior exercised by the
  Odoo test.
- Float edge cases (NaN, infinity) and currency rounding: Odoo compares the
  raw monetary floats, and so does the port.

Evidence: `odoo-old/addons/l10n_es_website_sale/` (Odoo 20 @
67611077d3ee), `odoo-old/addons/l10n_es/models/res_company.py:9-13`,
`odoo-old/odoo/orm/models.py:3339-3346` for `_check_company_domain`, and the
tests under `packages/addon-l10n-es-website-sale/tests/`.
