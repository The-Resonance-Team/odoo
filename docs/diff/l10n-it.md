# Italy localization behavior

`packages/addon-l10n-it` ports the pure, DB-free behavior of Odoo 20's
`l10n_it` addon, read from the pinned checkout at commit `67611077d3ee`
(`odoo-old/addons/l10n_it`). The public entry point is
`packages/addon-l10n-it/index.ts`; everything under `lib/` is private
(`packages/README.md`). The package creates no database rows: chart data is
carried as generated JSON bundles with typed surfaces, and the model behavior
is exported as pure functions that take and return plain values.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
covered by `packages/addon-l10n-it/tests/`; "Unknown" means no evidence.

| Odoo 20 method or record | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_it_exempt_reason` selection | `models/account_tax.py:9-35` | `IT_EXEMPT_REASONS`, `itExemptReasonLabel` | **Ported, verified** for all 21 codes, their order, the verbatim labels (including the N6.7 "esettori" typo) and a lookup of an undeclared code. The `it_IT` translations from `i18n/it.po` are not ported. |
| `_l10n_it_edi_check_exoneration_with_no_tax` | `models/account_tax.py:37-48` | `itExonerationIssues` | **Ported, verified** for the non-IT skip, a 0% percent tax with a missing code, missing notes or empty HTML, code plus visible notes, non-zero and group taxes, and the exact `N6` split-payment check. Odoo raises the first issue; the rewrite returns issues in raise order (ValidationError then UserError). The `@api.constrains` trigger is not ported. The plain `N6` code is not in the declared selection (only N6.1-N6.9), so the user error is unreachable from the shipped data. HTML conversion is a minimal `html2plaintext` (`odoo/tools/mail.py:617-695`) without its link and image references. |
| `_l10n_it_filter_kind` | `models/account_tax.py:50-55` | `itFilterKind` | **Ported, verified** for `vat` and other kinds, group flattening, sequence/id order and the 2-digit HALF-UP comparison against zero. `flatten_taxes_hierarchy` is `_flatten_taxes_and_sort_them` (`addons/account/models/account_tax.py:877-903`): children replace a group, one level only, first occurrence wins. Odoo's recordset becomes plain nodes with a caller-supplied numeric id; `float_compare`'s IEEE-754 epsilon is idealized to exact decimal rounding. |
| `_l10n_it_is_split_payment` | `models/account_tax.py:57-75` | `itIsSplitPayment`, `itTaxTagNames` | **Ported, verified** for invoice tax and base tags (deduplicated in line order), an empty tag set, a missing VE38 line and the tag intersection. The `account.report.line` search on country IT and code VE38 and `expression_ids._get_matching_tags()` are not ported: the caller supplies the VE38 tag names, or null when the line does not exist. |
| `_get_carryover_target_expression` | `models/account_report.py:10-19` | `itCarryoverTargetExpression` | **Ported, verified** for VP14 in December with a VP8 target, November, another line, a VP7 target, a null target, a datetime string and invalid dates. It returns the short xmlid `tax_monthly_report_line_vp9_applied_carryover` (Odoo returns the recordset of `l10n_it.` same). The base implementation (`super()`) is not ported. |
| `_message_set_main_attachment_id` | `models/account_move.py:9-12` | `itForceMainAttachment` | **Ported, verified** for the decision: a main attachment whose mimetype is `application/pkcs7-mime` forces the flag, otherwise `force` is unchanged. The super call's attachment selection and its `filter_xml` argument are out of scope. |
| `_get_it_template_data` | `models/template_it.py:9-11` | `itChartTemplateDefaults().templateData` | **Ported**: the method returns an empty mapping, pinned as `{}`. |
| `_get_it_res_company` | `models/template_it.py:13-36` | `itChartTemplateDefaults().company` | **Ported** as a mapping under Prisma `CompanyAccount` field names: 16 fields, including fiscal country `base.it`, the bank/cash/transfer prefixes, the POS receivable, currency-exchange, early-payment gain/loss, default sale/purchase taxes, expense, income, receivable, payable and stock valuation accounts. `deferred_expense_account_id` and `deferred_revenue_account_id` have no column in the pinned schema and are recorded in `skipped` with reason `no_column`. Every xmlid target is checked against the bundle and an unknown one throws `ItReferenceError` code `unknown_template_default_target`; the mapping is not applied by this package. |
| `_get_it_account_account` | `models/template_it.py:38-45` | `itChartTemplateDefaults().accounts` | **Ported** for the single `1404` override (`accountStockExpenseId` 4101, `accountStockVariationId` 4131), with the same fail-closed reference check. |
| `account.account.tag` data | `data/account_account_tag.xml` | `IT_ACCOUNT_TAGS` | **Ported as data**: 17 tags with English and Italian names and applicability. No ORM records are created. |
| `account.account` chart data | `data/template/account.account-it.csv` | `IT_ACCOUNTS` | **Ported as data**: 189 accounts with code, translated name, account type, reconcile/non-trade flags and balance-sheet tags. |
| `account.tax.group` chart data | `data/template/account.tax.group-it.csv` | `IT_TAX_GROUPS` | **Ported as data**: 14 groups, all with country `base.it`, translated names and preceding-subtotal labels, POS receipt labels. |
| `account.fiscal.position` chart data | `data/template/account.fiscal.position-it.csv` | `IT_FISCAL_POSITIONS` | **Ported as data**: 6 positions with sequence, auto-apply, VAT-required, country or country group and translated notes. The `account.europe_vat` country group is external base data and is not created. |
| `account.tax` chart data | `data/template/account.tax-it.csv` | `IT_TAXES` | **Ported as data**: 110 taxes (4 group taxes) and 526 repartition lines, with exact decimal amounts, type, group, active, scope, children, legal notes, price-include override, fiscal positions, original taxes, exigibility, cash-basis account, include-base flag and exoneration code. Empty CSV cells stay null to mean Odoo's field default. No loader creates them. |
| Tax report data | `data/tax_report/account_monthly_tax_report_data.xml`, `account_withholding_report_data.xml`, `account_annual_tax_report_data.xml`, `annual_report_sections/{va,ve,vf,vh,vj,vl}.xml` | `IT_TAX_REPORT_DATA` plus `reportColumns`, `reportLines`, `reportExpressions`, `reportTaxTagNames`, `sectionReportXmlids`, `reportSequences` | **Ported as structure**: every XML record verbatim (360 records: monthly 50, withholding 10, annual container 1, sections 22/85/150/20/22/50), in document order with ref, eval and nested one2many values. The shape helpers read columns, lines and expressions, distinct tax-tag names, the annual section refs and the XML loader's sequence assignment (`odoo/tools/convert.py:628,662-666`). The report engine, options and evaluation are not ported. |

## Chart and tax data

The two bundles are generated once from the pinned sources and are never read
from `odoo-old` at runtime. Their typed surfaces document the provenance and
every count:

- `lib/bundle.json` (typed by `lib/bundle.ts`): 17 account tags, 189
  accounts, 14 tax groups, 6 fiscal positions, 110 taxes, 526 repartition
  lines. Local xmlids are template-local (the `l10n_it.` prefix is stripped);
  external references such as `base.it` and `account.europe_vat` keep their
  module-qualified form.
- `lib/report-bundle.json` (typed by `lib/report.ts`): the monthly,
  withholding, annual and six annual-section reports as record trees.

## Out of scope

- ORM loading, recordsets, compute/store wiring, constraints, onchanges,
  defaults, access rights and translations.
- Views, menus, actions, PDF/XLSX rendering and the tax report engine.
- `l10n_it_edi` and the `account_edi_ubl_cii` dependency: EDI export and
  import, document types, sender/receiver logic. Tax id and fiscal code
  validation is not in `l10n_it`; it lives in
  `l10n_it_edi/models/res_partner.py`, outside this reference.
- Demo data (`demo/account_demo.py`, `demo_company.xml`), migrations and
  `i18n/it.po`.
- Chart template application to a company: merging defaults, the second pass,
  default taxes by `type_tax_use` and journal creation.
- Partner/company country helpers, export decisions and domain/context
  builders: `l10n_it` has none beyond the mappings above. The only country
  behavior is the `base.it` reference in the template and the data, and the
  only export-related decision is the PKCS#7 main-attachment force.

`l10n_it` has no `tests/` directory at the pin, so expected values are
transcribed from the model code and the data files instead of Odoo tests.

## Evidence

- `cd packages/addon-l10n-it && bun check`: no type errors in 19 files.
- `cd packages/addon-l10n-it && bun test`: 52 tests with 954 expects across 8
  files, all passing.
- Declared addon tier: Tier 1 of `.dependency-cruiser.cjs` (the package
  imports no other addon).
- Branch `xirothedev/wave45-l10n-it`, reference `l10n_it` at
  `67611077d3ee`.
