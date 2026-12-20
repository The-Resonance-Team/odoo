# Uruguay localization behavior

`packages/addon-l10n-uy` ports the pure behavior of Odoo 20's `l10n_uy`
addon, plus the Uruguay branch of the base RUT check it exercises. The public
entry point is `packages/addon-l10n-uy/index.ts`; `lib/` stays private and the
chart and report data live in generated `lib/bundle.json` and
`lib/report-bundle.json` (typed by `lib/bundle.ts` and `lib/report.ts`).
`generate/` holds the one-off generators that read the pinned odoo-old
checkout; nothing reads it at runtime.

No ORM loader is ported: chart installation, record creation, views, report
rendering, e-invoice sending and demo data stay with the ledger.

## Chart data and template defaults

The bundle carries the five template CSVs and the document type CSV verbatim
as data: 167 `account.account` rows, 5 `account.depreciation.model` rows,
2 `account.fiscal.position` rows, 4 `account.tax.group` rows, 12
`account.tax` rows with 48 repartition lines and 18 distinct tag names, and
51 `l10n_latam.document.type` rows. `account.chart.template._parse_csv`
(`addons/account/models/chart_template.py:1346-1398`) is mirrored by the
generator: empty cells are skipped, `field@lang` cells are kept as
translations, and continuation rows append sub-records. Odoo's
`code_digits` normalization (default 6, chart_template.py:462, :548-553) is
loader behavior and is not applied, so `code` is the CSV text.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_uy_template_data` | `models/template_uy.py:10-11` | no value in `uyChartTemplateDefaults` | **Ported**: the method returns no template data, so no `code_digits`/`name` override exists. |
| `_get_uy_res_company` | `models/template_uy.py:13-41` | `uyChartTemplateDefaults().company` | **Ported as data** (23 fields), verified against the bundle. `deferredExpenseAccountId`, `deferredRevenueAccountId` and `downpaymentAccountId` have no column in the pinned schema; `accountProductionWipAccountId` and `accountProductionWipOverheadAccountId` are CompanyStockAccount columns, not CompanyAccount. Applying the values is a **Gap** (no loader). |
| `_get_uy_account_journal` | `models/template_uy.py:43-57` | `uyChartTemplateDefaults().journals` | **Ported as data**: sale 0001 and purchase 0002, both `refundSequence: false`, purchase default account `uy_code_5401`. |
| `_get_uy_account_account` | `models/template_uy.py:59-73` | `uyChartTemplateDefaults().accounts` | **Ported as data**: 9 account rows with asset depreciation/expense and stock variation targets. |
| `account.tax` template rows | `data/template/account.tax-uy.csv` | `UY_TAXES` | **Ported as data**: 12 percent VAT taxes, exact decimal amounts as text, `price_include_override` for vat7-vat10, `original_tax_ids` for the export exempt taxes, fiscal position links. |
| `account.tax.group` template rows | `data/template/account.tax.group-uy.csv` | `UY_TAX_GROUPS` | **Ported as data** (4 UY groups). |
| `account.account` template rows | `data/template/account.account-uy.csv` | `UY_ACCOUNTS` | **Ported as data**: code, type, reconcile, taxes, depreciation model and en/es names. |
| `account.fiscal.position` template rows | `data/template/account.fiscal.position-uy.csv` | `UY_FISCAL_POSITIONS` | **Ported as data** (local Uruguay and exportation). |
| `account.depreciation.model` template rows | `data/template/account.depreciation.model-uy.csv` | `UY_DEPRECIATION_MODELS` | **Ported as data** (5 linear/no-depreciation models). |
| `l10n_latam.document.type` rows | `data/l10n_latam.document.type.csv` | `UY_DOCUMENT_TYPES` | **Ported as data** (51 rows, 42 with a non-zero code). |
| `AccountTax.l10n_uy_tax_category` | `models/account_tax.py:8-12` | `UY_TAX_CATEGORIES` | **Ported as the selection value** (`vat` → VAT); the field itself has no column in the pinned schema, so storage is a **Gap**. |
| chart loading / xmlids / company map | `addons/account/models/chart_template.py` | none | **Out of scope** (ORM loader and database writes). |

## Documents, sequences and company flags

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `UY_DOC_SUBTYPES` | `models/account_move.py:7-13` | `UY_DOC_SUBTYPES` | **Ported**, the five document families. |
| `_l10n_uy_get_formatted_sequence` | `models/account_move.py:26-27` | `uyFormattedSequence` | **Ported, verified**: `"%s A%07d"`. |
| `_get_starting_sequence` | `models/account_move.py:19-24` | `uyStartingSequence` | **Ported, verified** for the UY documents branch; `null` means the super implementation decides, which is not modelled. |
| `_get_last_sequence_domain` | `models/account_move.py:29-33` | none | **Gap**: it composes a SQL condition from the base ORM query; the port has no SQL builder. |
| `_get_l10n_latam_documents_domain` | `models/account_move.py:35-49` | `uyDocumentsDomain` | **Ported, verified** for invoice/refund/debit-note internal types, the fiscal country filter, the family restriction and the non-UY/no-origin fallbacks. The base domain is `l10n_latam_invoice_document` `account_move.py:208-219`. Odoo intersects Python sets, so the tuple order is unspecified; the port keeps family order (the filter is order-insensitive). |
| `_format_document_number` | `models/l10n_latam_document_type.py:10-35` | `formatUyDocumentNumber` | **Ported, verified** for formatting, code `0`, empty numbers, non-UY identity and every rejection branch. Raises a typed `invalid_document_number` with the Odoo UserError text. |
| `_localization_use_documents` | `models/res_company.py:8-11` | `localizationUseDocuments` | **Ported, verified**. The super implementation (`l10n_latam_invoice_document/models/res_company.py:8-11`) returns False. |
| `l10n_latam_use_documents` compute | `l10n_latam_invoice_document/models/account_move.py:102-105` | not ported | **Gap**: journal/move-type compute, caller input in `uyStartingSequence`. |

## Partner identifiers and RUT

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_uy_ci_nie_validate` / `uy_ci_validate` / `uy_nie_validate` | `tools/partner_identifiers.py:14-36` | `uyCiValidate`, `uyNieValidate` | **Ported, verified** against the Odoo test vectors (`tests/test_check_vat.py`). Raises `invalid_identifier_format` / `invalid_identifier_checksum`; Odoo's stdnum exception classes are mapped to those codes. Non-ASCII decimal digits are a **Gap**. |
| `DGI_FOREIGN_COUNTRY_CODES` | `tools/partner_identifiers.py:39` | `DGI_FOREIGN_COUNTRY_CODES` | **Ported** (`AR`, `BR`, `CL`, `PY`). |
| `UY_ADDITIONAL_IDENTIFIERS_METADATA` | `tools/partner_identifiers.py:41-75` | `UY_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported**: labels/help/placeholder/category/countries and the CI/NIE validators. `LazyTranslate` is resolved to the English msgid; the ORM metadata plumbing is **Gap**. |
| `_get_all_additional_identifiers_metadata` | `models/res_partner.py:13-14` | metadata constant | **Ported as the UY half**: the merge with the super mapping is the caller's. |
| `_get_portal_additional_identifiers_whitelist` | `models/res_partner.py:16-25` | `portalAdditionalIdentifiersWhitelist` | **Ported, verified** for UY company + UY/AR/BR/CL/PY/other/no country and a non-UY company. The super whitelist is empty (`addons/account/models/partner.py:840-845`). |
| `check_vat_uy` | `odoo/addons/base/models/res_partner.py:2273-2293` | `checkUyVat`, `splitUyVat`, `uyRutCheckDigit` | **Ported, verified** against `tests/test_check_vat.py` valid/invalid RUT vectors and the prefix/zero/`001` branches. `splitUyVat` mirrors the stdnum compact used by `split_vat` (`odoo/tools/business_data.py:34-74`); dots are kept, as the Odoo test requires. The full `_check_vat` framework is **Gap**. |

## Tax report structure

`lib/report-bundle.json` carries `data/account_tax_report_data.xml`: 1
`account.report` (`tax_report`, root `account.generic_tax_report`, country
`base.uy`, `allow_foreign_vat`), 1 column, 26 lines and 20 expressions (18
`tax_tags` and 2 `external`). Sequences are the XML loader's shared
`auto_sequence` counter (report 10, column 20, lines 30-280), foldability is
`_compute_foldability` (`addons/account/models/account_report.py:490-502`),
and each expression records its verbatim formula plus the tag it reads
(`_get_tax_tags_domain`, `account_account_tag.py:87-95`). The 18 referenced
tag names are exactly the 18 tags of the tax bundle. Lines also keep the
`aggregation_formula` shortcut; Odoo's inverse turns it into a `balance`
aggregation expression at load (`account_report.py:581-583`, :604-607),
which this bundle does not synthesize.

| Area | Status |
| --- | --- |
| XML structure, formulas and references | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Gap**: no report loader is ported |
| Report engine (formula evaluation, rendering) | **Unknown / not built** |
| PDF/XLSX export and UI | **Not built** |
| Fields not set by the XML (computed option filters inherited from the root report, ...) | **Unknown**: not recorded, no parity claimed |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-uy/tests/`: the bundle
counts and representative rows, the template-default mapping and its
fail-closed checks, the tax account closure, document number formatting and
rejections, document families and the domain builder, company flags, CI/NIE
and RUT vectors, the portal whitelist and the report structure.

Unknown or not implemented:

- ORM fields, computes, constraints, access rules, translations and the
  chart/report loaders.
- `_get_last_sequence_domain` and the base VAT validation framework.
- Views (`views/account_tax_views.xml`), the tax report rendering, demo data
  (`demo/`) and the `UYI` currency activation (`data/res_currency_data.xml`).
- The `partner_cfu` contact (`data/res_partner_data.xml`) is an ORM data
  record, not pure behavior.
- Non-ASCII decimal digits in the CI/NIE and RUT validators.

Evidence: `odoo-old/addons/l10n_uy/` (models, tools, data, tests),
`odoo-old/odoo/addons/base/models/res_partner.py:2273-2293`,
`odoo-old/odoo/tools/business_data.py:34-74`,
`odoo-old/addons/l10n_latam_invoice_document/models/`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`, and the tests under
`packages/addon-l10n-uy/tests/`.