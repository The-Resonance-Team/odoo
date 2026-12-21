# Canada localization behavior

`packages/addon-l10n-ca` ports the pure part of Odoo 20's `l10n_ca` addon. The
public entry point is `packages/addon-l10n-ca/index.ts`; every implementation
module stays private under `lib/` and the generated template/report data lives
in `lib/bundle.json` and `lib/report.json`.

Nothing here writes to a database. The addon's ORM loading (chart template
application, fields, views, reports and the 1.1 data migration) is out of scope,
so no endpoint or storage behavior is claimed. Status is per method, not general
parity: "Ported, verified" means the listed cases are checked by the package
tests; "Ported as data" means the rows are carried but no engine consumes them.

## Chart-template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ca_template_data` | `l10n_ca/models/template_ca.py:9-13` | `caChartTemplateDefaults().codeDigits` | **Ported** as `'0'`: the CA account CSV has no code column. |
| `_get_ca_res_company` | `template_ca.py:15-55` | `caChartTemplateDefaults(state).company`, `caDefaultTaxesForState` | **Ported as mapping**; the company write and the related sidecar fields are out of scope. |
| `_get_ca_account_journal` | `template_ca.py:57-63` | `caChartTemplateDefaults().journals` | **Ported as mapping** (bank journal default account). |
| `_get_ca_account_account` | `template_ca.py:65-71` | `caChartTemplateDefaults().accounts` | **Ported as mapping** (inventory valuation stock variation account). |
| `_get_ca_account_fiscal_position` | `template_ca.py:73-80` | `caFiscalPositionSequenceForState` | **Ported, verified** for all 13 province/territory codes, a lowercase code, a non-Canadian code and an unset state (`{}`). |
| `_get_accounts_data_values` | `template_ca.py:81-87` | `caCashDifferenceExpenseDescription` | **Ported** for the `account_fiscal_country_id.code == 'CA'` condition and the English description; the `super()` implementation belongs to `addon-account` and is not re-ported. |

The province default-tax table (`template_ca.py:18-28`) is
`CA_PROVINCE_DEFAULT_TAXES`: BC, MB, QC, SK, ON, NB, NL, NS, PE get their
combined or HST tax; AB, NT, NU, YT and an unset state fall back to
`gst_sale_tax_5` / `gst_purchase_tax_5` (`template_ca.py:28`).
`CA_PROVINCES` maps each code to its `base.state_ca_<code>` record and fiscal
position, derived from the fiscal-position CSV instead of a second hand table.

Every xmlid target is checked against the bundle when the defaults are built: a
bundle missing an account, tax or fiscal position throws
`unknown_template_default_target` instead of returning a dangling default.

## Chart data bundle

`lib/bundle.json` is generated from the five template CSVs by
`generate/bundle.ts`; `lib/bundle.ts` is its typed surface.

| Odoo 20 data | Rows | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.account-ca_2023.csv` | 149 (134 active) | `CA_ACCOUNTS` | **Ported as data**: names/descriptions en + `@fr`, type, parent, reconcile, non-trade, depreciation and asset account links. |
| `account.tax.group-ca_2023.csv` | 8 | `CA_TAX_GROUPS` | **Ported as data**: CA country, en + `@fr` names. |
| `account.fiscal.position-ca_2023.csv` | 14 | `CA_FISCAL_POSITIONS` | **Ported as data**: 13 domestic positions + International, sequence, state, en + `@fr` names. The account mapping columns are empty. |
| `account.tax-ca_2023.csv` | 32 taxes (23 percent, 9 group), 92 repartition lines, 90 tag names, 38 fiscal-position links, 18 children, 64 originals | `CA_TAXES` | **Ported as data**: amounts as CSV decimals, type, group, children, fiscal positions, original taxes, repartition type/document/tags/account. |
| `account.depreciation.model-ca_2023.csv` | 5 | `CA_DEPRECIATION_MODELS` | **Ported as data**. Storage is a **Gap**: the pinned Prisma schema has no depreciation model. |

Comments and views are **out of scope**; loading these rows into the ledger is
also out of scope (no loader is provided).

## Fiscal-position behavior

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.company.write` state hook | `l10n_ca/models/res_company.py:9-13` | `localFiscalPositionSequenceUpdates` | **Ported** as the decision (only a `ca_2023` company with a matching position is updated); the ORM write is out of scope. |
| `_update_l10n_ca_fiscal_position` | `res_company.py:15-23` | `localFiscalPositionSequenceUpdates`, `applyFiscalPositionSequenceUpdates` | **Ported, verified** with the addon's own tests: ON then QC become domestic; a branch with no positions leaves the parent sequence unchanged. Also non-CA chart, unset state, non-Canadian state and a countryless position outside the minimum. |
| `_compute_domestic_fiscal_position_id` | `account/models/company.py:436-446` | `domesticFiscalPosition` | **Ported, verified** for lowest sequence, countryless positions with/without a country group, a sequence tie and an unset fiscal country. |
| `l10n_ca_pst` related fields | `res_company.py:7,29-30` | `pstLabel`, `showPst*` | **Out of scope** as ORM related fields; their display decisions are ported below. |
| `module_l10n_ca_payment_cpa005` | `models/res_config_settings.py:4-7` | - | **Out of scope**: a module-install flag. |
| 1.1 tax migration | `migrations/1.1/end-migrate-update_taxes.py` | - | **Out of scope**: data migration over the ORM. |

## Tax report structure (GST/HST, PST BC, PST MB, QST, PST SK)

`lib/report.json` is generated from `data/tax_report.xml` by
`generate/report.ts`; `lib/report.ts` is its typed surface and the pure
formula readers.

| XML records | Count | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.report` | 5 | `CA_TAX_REPORTS` | **Ported as data**: GST/HST, PST BC, PST MB, QST, PST SK; CA country, generic tax root report, `allow_foreign_vat`, `availability_condition = country`. |
| `account.report.column` | 6 | `columns` | **Ported as data** (the QST report has the GST/HST and QST columns). |
| `account.report.line` | 67 | `lines` | **Ported as data**: code, en + `@fr` name, hierarchy level, parent from `children_ids`, aggregation formula. |
| `account.report.expression` | 64 | `expressions` | **Ported as data**: label, engine (39 `tax_tags`, 23 `aggregation`, 2 `external`), formula, subformula. |

The XML sets no sequence; records of the three models that declare a sequence
field (report, column, line) get the Odoo XML loader's `auto_sequence` value
(10, 20, ... in document order, `odoo/tools/convert.py:472-475,661-665`).
Expressions have no sequence field and get none. `caTaxTagNames()` returns the 39 tax tag
names read by the `tax_tags` formulas and `caAggregationLineCodes()` the 51 line
codes referenced by aggregation formulas.

The report engine (`account_reports`) is not in the pinned tree, so formula
evaluation and rendering are **Unknown / not built**; PDF/XLSX export and the UI
are **out of scope**.

## PST/QST display and country helpers

| Odoo 20 expression | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Company external layout PST | `views/report_template.xml:3-25` | `showPstInExternalLayout`, `pstLabel` | **Ported, verified** for CA/non-CA, empty number and the TQ label. The folder layout always prints "PST:"; its visibility is the same country + number condition. |
| Invoice document PST | `views/report_invoice.xml:2-21` | `showPstOnInvoice`, `pstLabel` | **Ported, verified** for set/empty number. |
| Partner form field | `views/res_partner_view.xml:10` `'CA' not in fiscal_country_codes` | `showPstPartnerField` | **Ported, verified**. The `res.partner.l10n_ca_pst` column exists in the `PartnerL10nCa` sidecar; the field/onchange wiring is out of scope. |
| Company form field | `views/res_company_view.xml:10` `country_code != 'CA'` | `showPstCompanyField` | **Ported, verified**. |
| Settings field | `views/res_config_settings_views.xml:13,22` | `showPstCompanyField` | **Ported** with the same country predicate. |

There are no explicit domain or context builders in the addon's Python: the only
conditional expressions are these view `invisible` attributes, ported as
predicates. No export code exists in the addon either; the invoice/report
templates are display only.

## Business number (BN/GST) validation

`l10n_ca` itself defines no BN/GST validator. Canadian partners are validated by
`base`, so the companion behavior is ported because it is what a Canadian
company's GST/HST number goes through:

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `format_vat_ca` | `odoo/addons/base/models/res_partner.py:2376-2390` | `formatCaBusinessNumber` | **Ported, verified**: uppercase, then stdnum compact (remove `-` and space, strip). |
| `_check_vat_number` (CA branch) | `base/models/res_partner.py:1509-1513` -> `stdnum.ca.bn.is_valid` | `validateCaBusinessNumber`, `isCaBusinessNumberValid` | **Ported, verified** against `base/tests/test_vat_numbers.py:180-207`: 9-digit BN and the RT/RP/RC/RM BN15 forms, separators and lowercase, wrong check digit, too short, unknown program identifier, short reference and a non-digit. |

The port follows `python-stdnum` 1.19 `stdnum/ca/bn.py` (pinned by
`requirements.txt:46-47`): length 9 or 15, digit-only first 9, Luhn check, program
identifier in RC/RM/RP/RT and a 4-digit reference. Error names mirror stdnum's
exception classes; Odoo's translated `ValidationError` message is not ported.

## Not in the addon

- No Canadian tax, BN or GST check in `l10n_ca` Python; the only validation is
  base's VAT check above.
- No export decision (no XLSX/PDF/EDI code); the tax report XML only declares
  the reports.
- No domain or context builder, and no partner/company country helper beyond
  `account_fiscal_country_id.code == 'CA'` (`template_ca.py:83`) and the view
  `invisible` expressions.
- No French language resolution: the `@fr` values are kept verbatim under
  `fr`, not mapped to an Odoo language record.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ca/tests/`: the bundle counts
and representative rows, every template default and province fallback, the
fiscal-position sequence behavior from the addon tests, the report counts,
auto sequences, parent links, formulas and tag/aggregation references, the PST
display decisions, and the BN vectors.

Unknown or not implemented: ORM chart loading, record creation, model fields,
access rules, company context, translations, views, report evaluation and
rendering, PDF/XLSX export, and the 1.1 migration.

Evidence: `odoo-old/addons/l10n_ca/models/template_ca.py`,
`models/res_company.py`, `models/res_partner.py`,
`models/res_config_settings.py`, `data/tax_report.xml`,
`data/template/*.csv`, `tests/test_fiscal_position.py`,
`odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/odoo/addons/base/tests/test_vat_numbers.py`,
`odoo-old/odoo/tools/convert.py`, and `packages/addon-l10n-ca/`.
