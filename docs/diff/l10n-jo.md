# Jordan localization behavior

`packages/addon-l10n-jo` ports the pure part of Odoo 20's `l10n_jo` addon
(`odoo-old` @67611077d3ee): the `jo_standard` chart-template data, its
chart-template defaults and the GST Return tax report structure. The public
entry point is `packages/addon-l10n-jo/index.ts`; the data lives in
`lib/bundle.json` and `lib/report-bundle.json`, typed by `lib/bundle.ts` and
`lib/report.ts`, and the defaults mapping is `lib/template-defaults.ts`.

No ORM loader is built in this slice: creating the chart, taxes, report rows,
journals or demo records in a database is out of scope, so no database or
endpoint behavior is claimed. The addon ships no views and no reports.

## Method mapping

Status is per method, not general parity. "Ported as data" means the values are
exposed and pinned by tests but nothing applies them to a database row.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_jo_standard_template_data` | `l10n_jo/models/template_jo_standard.py:9-13` | `joChartTemplateDefaults().codeDigits` | **Ported**: `code_digits` is `'6'`. |
| `_get_jo_standard_res_company` | `template_jo_standard.py:15-40` | `joChartTemplateDefaults().company` | **Ported as data**: all 20 fields, under Prisma field names. **Gap**: no loader consumes the mapping, `deferredExpenseAccountId` and `deferredRevenueAccountId` have no column anywhere in the pinned schema, and `stockAccountProductionCostId` lives on `CompanyMrpAccount`, not `CompanyAccount`. |
| `_get_jo_standard_account_journal` | `template_jo_standard.py:42-50` | `joChartTemplateDefaults().journals.cash` | **Ported as data**: name `Cash` with its `ar.po` translation, `type` cash, `show_on_dashboard` true. |
| `_get_jo_standard_account_account` | `template_jo_standard.py:52-59` | `joChartTemplateDefaults().accounts.jo_account_100502` | **Ported as data**: stock expense and stock variation accounts. |
| Chart CSV loading (`account.account`, `account.tax.group`, `account.fiscal.position`, `account.tax`) | `l10n_jo/data/template/*.csv` | `JO_ACCOUNTS`, `JO_TAX_GROUPS`, `JO_FISCAL_POSITIONS`, `JO_TAXES` | **Ported as data** (169 accounts, 5 groups, 2 positions, 29 taxes with 116 repartition lines); **Out of scope**: the ORM create/write of those rows. |
| Tax report XML | `l10n_jo/data/account_tax_report_data.xml` | `JO_TAX_REPORT` | **Ported as structure** (1 report, 2 columns, 41 lines, 58 expressions); **Out of scope**: creating the `account.report*` rows and evaluating the report. |
| Demo data | `l10n_jo/demo/demo_company.xml`, `demo/demo_partner.xml` | - | **Out of scope**: ORM records plus a `try_loading` call. |
| Tax id / fiscal code validation, partner/company country helpers, export decisions, domain/context builders | none in `l10n_jo` | - | **Not present** in this addon, so there is nothing to port; the task list is generic across localizations. The only country use is `account_fiscal_country_id = base.jo` and the two fiscal positions' `country_id`. |

## Chart, tax and fiscal-position data

`JO_ACCOUNTS`, `JO_TAX_GROUPS`, `JO_FISCAL_POSITIONS` and `JO_TAXES` transcribe
every CSV row in file order. Values follow Odoo's `_parse_csv`
(`account/models/chart_template.py:1347-1400`): empty cells stay `null` (the
Odoo default then applies), booleans are real booleans, amounts are the exact
CSV decimal text and translated values keep `en_US` plus the `ar_001` column.

Faithful details worth naming:

- All 29 `jo_group_*` account rows are carried with `active: false` (for
  example `jo_group_02`) and all 140 `jo_account_*` postable accounts with
  `active: true`. `reconcile` and `non_trade` stay `null` where the CSV is
  empty.
- The six division taxes (the `*_t` import taxes and
  `jo_zero_sale_non_deductible`) keep `amount: '100.0'`,
  `includeBaseAmount: true` and `priceIncludeOverride: 'tax_included'`.
- `jo_zero_sale_export` keeps its `original_tax_ids` link to
  `jo_standard_sale_16`, and `eg_zero_purchase_exempted` keeps both fiscal
  positions.
- Tax group `jo_tax_group_16` keeps Odoo's own Arabic label `10% ضريبة`, which
  is a copy-paste error in the source; it is transcribed, not corrected.
- The Jordan fiscal position has `sequence` 19 and country JO; Non-Jordan has
  20 and no country.

What is not represented: repartition-line `factor_percent` and
`use_in_tax_closing` (not CSV columns here; Odoo defaults apply), tax
`sequence`/`tax_scope` (not set by this CSV), account company links, tax tag
records, and any write to the database.

## GST Return report structure

`JO_TAX_REPORT` carries the single `account.report` (`tax_report_vat_return`)
with its 2 columns, 41 lines and 58 expressions, including each line's
effective hierarchy level: Odoo's `_compute_hierarchy_level`
(`account/models/account_report.py:468-476`), not just the XML value, so a
section is 0, a root line 1 and a child 3 here. The XML root has no
`auto_sequence` attribute, so Odoo's loader assigns no sequence and every
unset `sequence` is the Integer default 0 (unlike `l10n_vn`, whose root sets
`auto_sequence`). `foldability` is the explicit XML value when set, else
Odoo's `_compute_foldability` (`account/models/account_report.py:490-502`)
with no groupby: a line with children is `always_unfolded`, one with an
aggregation or external expression is `never_unfolded`, the rest
`always_unfolded`. The four lines the XML marks `foldable` stay foldable even
with children.

Every expression keeps its verbatim formula (whitespace runs collapsed to one
space, which Odoo itself removes before evaluating), its subformula, date
scope, carryover target and what the formula reads: 42 tax tags for the
`tax_tags` expressions, 34 distinct line codes for the 15 `aggregation`
expressions and none for the single `external` expression. Four tags
(`12_t`, `13_t`, `16_t`, `17_t`) are referenced only by the report because no
tax in the bundle carries them; they are the manual-adjustment lines.

Not represented: evaluating the report, external values, carryover execution,
rendering, PDF/XLSX export and the UI.

## Verification

- `packages/addon-l10n-jo/generate/bundle.ts` regenerates both bundles from
  the pinned sources and asserts every count plus every xmlid cross-reference
  (parents, tax groups, fiscal positions, original taxes, repartition
  accounts, aggregation line codes).
- `packages/addon-l10n-jo/tests/bundle.test.ts` pins the counts and specific
  CSV rows, `tests/report.test.ts` pins the report structure and derived
  foldability/references, and `tests/template-defaults.test.ts` pins every
  template default and the fail-closed unknown-target cases.
- Independently of the generator, the bundle ids were diffed against the CSV
  ids, all 116 repartition lines and all 169 account field tuples against the
  CSV columns, and the report record ids and every aggregation/tax-tag formula
  against the XML text; all matched.

Evidence: `odoo-old/addons/l10n_jo/` at commit 67611077d3ee and the tests under
`packages/addon-l10n-jo/tests/`.