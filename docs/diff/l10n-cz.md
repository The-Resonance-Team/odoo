# Czech localization behavior

## Scope

Odoo 20 `l10n_cz` is a chart addon: one Python chart template, four small model
extensions, one data CSV per chart concept and a 925-line VAT Return XML.
`packages/addon-l10n-cz` ports the pure, DB-free behavior. The public entry
point is `packages/addon-l10n-cz/index.ts`; `lib/` stays private.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_cz/` unless stated otherwise). Line numbers are
that checkout's. "Ported" means the pure body is in `addon-l10n-cz` and
unit-tested; it does not mean the ORM wiring, the views or a database load is
ported.

## Chart data

The CSVs are deployment data, not methods. They are generated once into
`lib/bundle.json` by `generate/bundle.ts` (which mirrors
`account.chart.template._parse_csv`) and exposed through `lib/bundle.ts`.

| Odoo 20 data | Rows | Rewrite representation | Status |
| --- | --- | --- | --- |
| `data/template/account.account-cz.csv` | 322 accounts | `CZ_ACCOUNTS` (xmlid, translated name/description, code, type, reconcile, non_trade, tax ids, depreciation model) | **Ported as data.** Uniqueness of xmlid and code tested. |
| `data/template/account.tax-cz.csv` | 32 taxes, 148 repartition lines, 38 tag names | `CZ_TAXES` with every repartition line (factor, document type, account, tags) | **Ported as data.** Trailing spaces in Odoo names are kept. |
| `data/template/account.tax.group-cz.csv` | 4 groups | `CZ_TAX_GROUPS` | **Ported as data.** |
| `data/template/account.fiscal.position-cz.csv` | 4 positions, 4 account mappings | `CZ_FISCAL_POSITIONS` | **Ported as data.** |
| `data/template/account.depreciation.model-cz.csv` | 6 models | `CZ_DEPRECIATION_MODELS` | **Ported as data.** |
| `data/l10n_cz.tax_office.csv` | 214 tax offices | `CZ_TAX_OFFICES` | **Ported as data.** |
| ORM loading of the data files | - | none | **Out of scope:** the chart-template loader, xmlids and database rows. |

## Method mapping

### `account.move` (`models/account_move.py`)

`country_code` is `company_id.account_fiscal_country_id.code`
(`addons/account/models/account_move.py:338`).

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_taxable_supply_date` | `8-12` | `czTaxableSupplyDate` | **Ported, verified:** a CZ move without a date gets the context today; an existing date is kept and a non-CZ move is untouched (the base compute is a no-op, `account/models/account_move.py:1142-1143`). `test_cz_bank_rec_no_taxable_supply_date` only asserts that a statement move does not copy the statement date. |
| `_compute_show_taxable_supply_date` | `14-18` | `czShowTaxableSupplyDate` | **Ported, verified:** true for CZ non-entry moves, false for entries and non-CZ moves. |
| `_get_accounting_date_source` | `20-21` | `czAccountingDateSource` | **Ported, verified:** the taxable supply date wins on a CZ move; otherwise `invoice_date or date` (`account/models/account_move.py:901-903`). `test_cz_out_invoice_onchange_accounting_date` covers the CZ branch. |
| `_get_invoice_currency_rate_date` | `23-24` | `czInvoiceCurrencyRateDate` | **Ported, verified:** taxable supply date first, then `invoice_date or today` (`account/models/account_move.py:1164-1166`). |
| `_get_default_currency_rate_date` | `26-27` | `czDefaultCurrencyRateDate` | **Ported, verified:** taxable supply date first, then `invoice_date or create_date.date()` (`account/models/account_move.py:1168-1170`). |

### `res.partner.bank` (`models/res_bank.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_qr_vals` (czk_qr branch) | `9-36` | `buildCzkQrPayload` | **Ported, verified:** SPD 1.0 fields in dict order (ACC, AM, CC, DT, MSG, RN, PT, X-VS), falsy fields skipped, MSG cut at 60 and RN at 35 code points, X-VS the digits of the invoice name. Evidence: the expected string of `test_cz_qr_vals` (`tests/test_cz_qr.py:72-97`) transcribed with fixed values in `tests/cz-qr.test.ts`. AM uses Python `repr(float)` (`pythonFloatRepr`), so 100.0 stays `100.0`. |
| invoice search inside `_get_qr_vals` | `11-16` | `czQrInvoiceSearchDomain` | **Ported:** the `'|'` OR on `payment_reference` and `name`. The company domain is the caller's. |
| `_get_qr_code_generation_params` | `38-47` | `czkQrCodeGenerationParams` | **Ported:** 128x128 QR values, no quiet zone. Image rendering is out of scope. |
| `_get_error_messages_for_qr` | `49-61` | `czQrErrorMessages` | **Ported, verified:** the CZK currency, IBAN account type and IBAN number messages, in Odoo order, joined with CRLF; null when none. `test_cz_qr_code_generation` covers the non-CZK and non-IBAN cases. |
| `_get_available_qr_methods` | `63-67` | `availableCzkQrMethods` | **Ported:** appends `('czk_qr', 'CZK QR', 50)`. The label translation is not ported. |
| `sanitize_account_number` | `odoo/addons/base/models/res_partner_bank.py:8-11` | `sanitizeBankAccountNumber` | **Ported:** `re.sub(r'\W+', '', value).upper()`, null for an empty value. The caller supplies the raw number that Odoo stores sanitized. |

### `res.company` (`models/res_company.py`, `data/res_country_data.xml`)

| Odoo 20 field or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_cz_economic_activity_code` selection | `14-68` | `CZ_ECONOMIC_ACTIVITY_CODES` | **Ported as data:** all 50 options in source order. |
| `_compute_l10n_cz_relationship_person_authorized` | `85-91` | `czRelationshipPersonAuthorized` | **Ported, verified:** the person's `function`, or null. |
| `trade_registry`, `l10n_cz_tax_office_id`, `l10n_cz_person_authorized` | `9-13`, `70-76` | none | **Out of scope:** stored fields; the tax-office rows are in the bundle and exposed by `lib/tax-office.ts`. |
| `base.document.layout.account_fiscal_country_id` | `94-98` | none | **Out of scope:** related field of the document layout wizard. |
| `base.cz` `enforce_cities`, `address_view_id` | `data/res_country_data.xml:3-6` | `CZ_COUNTRY_SETTINGS` | **Ported as data.** The address view itself is out of scope. |

### `l10n_cz.tax_office` (`models/l10n_cz_tax_office.py`)

| Odoo 20 declaration | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order = 'workplace_code ASC'` | `7` | `TAX_OFFICE_ORDER`, `sortedTaxOffices` | **Ported, verified:** 214 rows, 2001 first and 3312 last. |
| `_rec_names_search = ('workplace_code', 'name')` | `8` | `TAX_OFFICE_NAME_SEARCH_FIELDS`, `taxOfficeNameSearchMatches` | **Ported:** ilike OR on both fields, empty term matches all. |
| `_workplace_code_unique` | `15-18` | `duplicateTaxOfficeWorkplaceCodes` | **Ported:** returns the violating codes; empty for the shipped registry. |
| action context `{'group_by': 'region'}` | `views/tax_office_view.xml` | `TAX_OFFICE_GROUP_BY_CONTEXT`, `taxOfficesByRegion` | **Ported.** |
| fields, access rules, views, menu | `10-13`, `security/ir.access.csv`, views | none | **Out of scope.** |

### `account.chart.template` (`models/template_cz.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_cz_template_data` | `10-14` | `czChartTemplateDefaults().codeDigits` | **Ported:** `'6'`. |
| `_get_cz_res_company` | `16-38` | `czChartTemplateDefaults().company` | **Ported as data:** all 17 defaults with their xmlid targets; a missing target fails closed with `unknown_template_default_target`. |
| `_get_demo_data_move` | `40-67` | `czDemoMoveTaxableSupplyDates` | **Ported:** the 18 listed demo moves copy `invoice_date` onto `taxable_supply_date`. Odoo mutates in place and raises KeyError for a missing key; the port returns a new map and ignores it. |
| `_get_cz_account_account` | `69-111` | `czChartTemplateDefaults().accounts` | **Ported as data:** the 9 account defaults (stock expense/variation, 8 asset depreciation/expense pairs). |
| `try_loading`, record creation | `migrations/1.1/end-migrate_update_taxes.py` | none | **Out of scope:** the chart loader and migration. |

### VAT Return (`data/tax_report.xml`)

`CZ_TAX_REPORT` in `lib/report.ts` carries the structure generated from the XML
by `generate/report.ts`: 1 report, 6 columns, 66 lines and 91 expressions
(50 `tax_tags`, 27 `aggregation`, 14 `external`), with translated names, verbatim
formulas and subformulas, parent links, computed hierarchy levels, foldability
and the references each formula reads.

- **Ported as data:** the structure above. Sequences are null because the XML
  root does not set `auto_sequence` (`odoo/tools/convert.py:628,661-665`).
- **Derived checks:** `lib/vat-report.ts` resolves tag references, lists the 12
  tags the report reads that the tax CSV does not define (Odoo creates them
  from the report), and checks that every aggregation target resolves.
- **Out of scope:** loading the rows into `account.report`/`account.report.line`
  tables, the report rendering and its options.

### Report templates (`views/report_invoice.xml`, `views/report_template.xml`)

| Odoo 20 decision | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| invoice "Company ID" block | `report_invoice.xml:4-24` | `czCompanyIdVisible` | **Ported:** an identifier and a CZ company. |
| invoice trade registry line | `report_invoice.xml:26-31` | `czTradeRegistryVisible` | **Ported:** a registry value and a CZ company. |
| external layout Company ID | `report_template.xml:3-24` | `czExternalLayoutCompanyIdVisible` | **Ported:** an identifier and a CZ fiscal country. |
| QWeb rendering | the templates | none | **Out of scope.** |

## Tax id and fiscal code validation

**Gap, none in this addon.** `l10n_cz` defines no VAT or company-id check.
`CZ_EN` (IČO) and `CZ_VAT` are base identifiers
(`odoo/tools/partner_identifiers.py:149-153,552-558`), and VAT validation
belongs to `base_vat`. The report templates only read the identifier, which is
what `czCompanyIdVisible` and `czExternalLayoutCompanyIdVisible` decide; no
validation is re-implemented here.

## Verified versus unknown

Verified by `packages/addon-l10n-cz/tests/`: the Odoo CZK QR string with its
field order, truncation and float repr; the QR check messages; the CZ date
source precedence; the chart-template mappings and their fail-closed check;
the economic activity list; the tax office order, uniqueness, name search and
region grouping; and the VAT report counts, hierarchy, foldability and
reference resolution.

Unknown or not implemented:

- ORM fields, computes, inverse methods, access rules, views, menus and
  translations.
- Chart loading, database rows, xmlids and the 1.1 migration.
- QR/barcode image rendering and the invoice report that embeds it.
- The `account_edi_ubl_cii` dependency: this addon adds no CZ-specific code to
  it.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`.
- Odoo `_()` translations are not applied: English source strings are
  returned, Czech translations are kept as data where the CSV has them.
- Odoo's demo-move helper mutates the vals dict and would raise KeyError for a
  missing demo key; the port returns a new map and ignores missing keys.
- Odoo raises TypeError when a bank account has neither holder nor partner
  name; the port treats the missing name as an empty string.
- Python slicing counts code points; the port does too.

Evidence: `odoo-old/addons/l10n_cz/` (models, data and tests),
`odoo-old/addons/account/models/account_move.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/addons/base/models/res_partner_bank.py`,
`odoo-old/odoo/tools/convert.py` and the tests under
`packages/addon-l10n-cz/tests/`.