# Morocco localization behavior

`packages/addon-l10n-ma` ports the pure, DB-free behavior of Odoo 20's
`l10n_ma` addon. The public entry point is `packages/addon-l10n-ma/index.ts`;
the typed chart/tax bundle (`lib/bundle.ts`), the VAT report structure
(`lib/report.ts`), the chart-template defaults (`lib/template-defaults.ts`),
the ICE helpers (`lib/document-layout.ts`, `lib/portal.ts`) and the payment
method decisions (`lib/payment-methods.ts`) are exported from it, and the
generated data lives in `lib/bundle.json` and `lib/report-bundle.json`.

The addon is data-heavy: its Python is four small models and a portal
controller, and most of its behavior is the PCG chart of accounts, the VAT
taxes and tags, and the 115-line VAT report. Recordsets, ORM fields, views,
QWeb rendering, the report engine and translations are not ported, so no
database or endpoint behavior is claimed. `ICE` validation itself is not in
`l10n_ma`: the addon only reads, displays and warns about the `MA_ICE`
additional identifier that the account/portal base modules validate.

## Chart and tax data

| Odoo 20 source | Rewrite representation | Status |
| --- | --- | --- |
| `data/template/account.account-ma.csv` (634 accounts) | `MA_ACCOUNTS` (`lib/bundle.ts`, data in `lib/bundle.json`) | **Ported as data**: xmlid, PCG code, en/fr/ar name, account type, reconcile/non-trade flags, depreciation model, tax ids and description. The chart-template loader that writes `account.account` rows is out of scope. |
| `data/template/account.tax-ma.csv` (77 taxes, 318 repartition lines) | `MA_TAXES`, `MA_TAG_NAMES` | **Ported as data**: amount text, type, tax group, exigibility, cash-basis transition account, fiscal positions, original taxes and each repartition line (type, document type, tags, account, factor percent). Tax records and tags are not written to the database. |
| `data/template/account.tax.group-ma.csv` (5 groups) | `MA_TAX_GROUPS` | **Ported as data**: name and Morocco country code. |
| `data/template/account.fiscal.position-ma.csv` (2 positions, 6 account mappings) | `MA_FISCAL_POSITIONS` | **Ported as data**: sequence, name, auto-apply/VAT-required flags, country and the source/destination account mappings. |
| `data/template/account.depreciation.model-ma.csv` (4 models) | `MA_DEPRECIATION_MODELS` | **Ported as data**: method, number, period and progress factor. |
| `demo/demo_company.xml`, `i18n/*.po`, `__manifest__.py` | none | **Out of scope**: demo records, translations and module metadata. |

Counts and reference closure are pinned by
`packages/addon-l10n-ma/tests/bundle.test.ts` and by the one-off generator
(`generate/bundle.ts`), which fails on drift and checks that every tax group,
account, fiscal position, original tax and depreciation model reference
resolves inside the bundle.

## Chart-template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ma_template_data` | `models/template_ma.py:9-13` | `maChartTemplateDefaults().codeDigits` | **Ported**: `'6'`. |
| `_get_ma_res_company` | `models/template_ma.py:15-41` | `maChartTemplateDefaults().company` | **Ported as data**: every literal and xmlid reference, keyed by the rewrite field name. Odoo's company id key is the caller's company. `tax_exigibility` is the source string `'True'` written to a Boolean company field, represented as `true`. The ORM write and its delayed second pass are out of scope. |
| `_get_ma_account_account` | `models/template_ma.py:43-73` | `maChartTemplateDefaults().accounts` | **Ported as data**: 24 accounts with their asset depreciation/expense or stock expense/variation targets. |
| `_post_load_data` | `models/template_ma.py:75-85` | `maPostLoadAssignments` | **Ported decision only**: for template `'ma'` both payment directions are reassigned after load; the bank-journal recordset and the account assignment are out of scope. |

A default whose target is absent from the loaded bundle throws
`MaTemplateError` with code `unknown_template_default_target` instead of
returning a dangling reference (covered in `tests/template-defaults.test.ts`).

## Journals and payment method lines

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_inbound_payment_method_line_ids` | `models/account_journal.py:7-9` | `maOutstandingAccountAssignment('inbound')` | **Ported decision only**: the chart template is always `'ma'`. The compute and the outstanding-account lookup are out of scope. |
| `_compute_outbound_payment_method_line_ids` | `models/account_journal.py:11-13` | `maOutstandingAccountAssignment('outbound')` | **Ported decision only**, same gap. |

## Company header and portal ICE

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_company_details` | `models/base_document_layout.py:10-18` | `companyDetailsWithIce` | **Ported, verified** for a MA company with an ICE, a non-MA company, a missing/empty ICE and HTML escaping of the ICE (Markup `%` escapes it). The `base.document.layout` field default and PDF rendering are out of scope. |
| `_is_morocco_fiscal_country` | `controllers/portal.py:6-7` | `isMoroccoFiscalCountry` | **Ported**: country code equals `'MA'`; null/undefined are not MA. |
| `_get_checkout_additional_identifiers_metadata` | `controllers/portal.py:9-13` | `checkoutAdditionalIdentifiersMetadata` | **Ported**: `MA_ICE` is removed from a copy of the metadata (the input is not mutated). The base metadata computation is out of scope. |
| `_prepare_address_form_values` | `controllers/portal.py:15-33` | `addressIceValues` | **Ported decision**: null means the rendering values are returned unchanged (address country and fiscal country both not MA); otherwise the current ICE and the warning (ICE exists and commercial fields are locked). The controller's rendering-value plumbing is out of scope. |
| `address_form_fields` template | `views/portal_address_templates.xml:5-27` | `addressFormShowsIce`, `addressFormHidesIce` | **Ported predicates**: the ICE block renders for the MA fiscal country and is hidden unless the address country is MA. QWeb is out of scope. |

The warning text is exported as `ICE_WARNING`.

## VAT report structure

`data/account_tax_report_data.xml` is represented as `MA_TAX_REPORT`
(`lib/report.ts`, data in `lib/report-bundle.json`): one report
(`tax_report_vat`), 4 columns, 115 lines and 198 expressions.

| Area | Status |
| --- | --- |
| XML structure, translated names, hierarchy, parent tree and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| `sequence` | **Ported**: Odoo's XML-loader auto-sequence counter (report 10, columns 20-50, lines 60-1200) |
| `foldability` | **Ported**: `_compute_foldability` for a report without groupby (65 always unfolded, 50 never unfolded) |
| `references` | **Ported**: tax tag names for `tax_tags` formulas, distinct line codes for `aggregation` formulas (including `if_other_expr_(above|below)` targets). No `account_codes` expression exists, so none is extracted |
| Report engine (formula evaluation, rendering), PDF/XLSX export and UI | **Unknown / not built**: no engine consumes the structure |
| Compute-derived report options (filters, opening date) | **Unknown**: only the XML-set `allow_foreign_vat` and `availability_condition` are recorded, plus the `load_more_limit`/`search_bar` model defaults |

One tax tag referenced by the report (`170T`) has no row in the tax CSV, so it
is report-only; every other referenced tag is in `MA_TAG_NAMES`. Every
aggregation line code resolves to a report line. Both facts are tested.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ma/tests/`: the chart/tax
counts and samples, tag-name derivation, fiscal-position mappings, template
default targets and fail-closed error, ICE header append/escape cases, the
portal ICE decisions and view predicates, the payment direction decisions, and
the report counts, sequences, foldability, verbatim formulas, scopes,
carryover target and reference closure.

Unknown or not implemented: ORM writes and computes, chart installation,
tax/tag records, database rows, views and QWeb, report evaluation and export,
translations, demo data, and the multi-record behavior of the Odoo methods
(the pure functions decide one record at a time).

Evidence: `odoo-old/addons/l10n_ma/` at commit 67611077d3ee
(`models/template_ma.py`, `models/account_journal.py`,
`models/base_document_layout.py`, `controllers/portal.py`,
`views/portal_address_templates.xml`, `data/template/*.csv`,
`data/account_tax_report_data.xml`), the pinned Odoo loader and report model
code cited in the generated modules, and the tests under
`packages/addon-l10n-ma/tests/`.