# New Zealand localization behavior

`packages/addon-l10n-nz` ports the pure, database-free part of Odoo 20's
`l10n_nz` addon at odoo-old commit `67611077d3ee`. The public entry point
is `packages/addon-l10n-nz/index.ts`; everything under `lib/` is private
implementation (`packages/README.md`). The package carries chart data and
decisions only: no ORM loading, no database writes, no views and no report
rendering.

## Method mapping

Status is per method or data file, not general parity. "Ported" means the pure
behavior is represented and pinned by the listed tests; "Out of scope" means
the behavior belongs to the ORM, the report engine or the UI, which this
package does not build.

| Odoo 20 method or data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_nz_template_data` (`code_digits`) | `models/template_nz.py:9-13` | `nzChartTemplateDefaults().codeDigits` (`'5'`) | **Ported** |
| `_get_nz_res_company` | `models/template_nz.py:15-40` | `nzChartTemplateDefaults().company` and `.companyMrp` | **Ported as data**: 19 CompanyAccount fields plus `stock_account_production_cost_id`, which the pinned schema stores on `CompanyMrpAccount` (`packages/pkg-db/prisma/models/mrp_account/sidecars.prisma`), not on CompanyAccount. The mapping fails closed on an unknown xmlid target. |
| `account.account` template rows | `data/template/account.account-nz.csv` | `NZ_ACCOUNTS` | **Ported as data definitions**: 101 rows verbatim (code, name, type, reconcile, non_trade). The CSV declares no parent. ORM creation is out of scope. |
| `account.tax.group` template rows | `data/template/account.tax.group-nz.csv` | `NZ_TAX_GROUPS` | **Ported as data definitions**: 3 groups, all with country NZ. |
| `account.fiscal.position` template rows | `data/template/account.fiscal.position-nz.csv` | `NZ_FISCAL_POSITIONS` | **Ported as data definitions**: 2 positions (NZ Domestic with country NZ, OS Partner with none). |
| `account.tax` template rows | `data/template/account.tax-nz.csv` | `NZ_TAXES`, `NZ_TAX_TAG_NAMES` | **Ported as data definitions**: 6 taxes, 24 repartition lines (base/tax x invoice/refund), exact decimal text, tag names split on `\|\|`, fiscal-position and original-tax links. |
| GST tax report structure | `data/account_tax_report_data.xml` | `NZ_GST_REPORT` | **Ported structure**: 1 report, 1 column, 15 lines, 7 expressions with verbatim formulas and their references. ORM loading and report evaluation are out of scope. |
| `_get_name_invoice_report` | `models/account_move.py:8-13` | `nzInvoiceReportName`, `isNzFiscalCountry` | **Ported**: returns the NZ template xmlid only when the template resolves and the company fiscal country is NZ, else null (defer to `super()`). |
| `res.currency` activation | `data/res_currency_data.xml` | `NZ_ACTIVATED_CURRENCIES` | **Ported as data**: NZD, AUD, JPY, INR, GBP. The `active = True` writes are ORM loading, out of scope. |
| l10n_nz 1.2 migrations | `migrations/1.2/pre-migrate.py`, `post-migrate.py` | `nzV12PreMigrateLabel`, `nzV12PostMigrateLabel` | **Ported label rewrite**: the box 13 expression label `balance` <-> `_upg_1.2balance`, scoped to `tax_report_box13_formula` as the SQL WHERE clause is. The SQL execution is out of scope. |
| Tax id / fiscal code validation | none in `l10n_nz` | none | **Not applicable**: the addon defines no NZ tax id or fiscal code validation, and `base_vat` has no NZ validator at the pin, so nothing is ported and none is invented. |
| Partner/company country helpers | `models/account_move.py:11` only | `isNzFiscalCountry` | **Ported**: the only country decision in the addon is the fiscal-country check for the invoice report. |
| Domain/context builders | none in `l10n_nz` | none | **Not applicable**. |
| Invoice QWeb view | `views/report_invoice.xml` | none | **Out of scope** (view rendering). |
| Demo company and partner | `demo/demo_company.xml` | none | **Out of scope** (ORM demo data). |
| Manifest, module install and auto-install | `__manifest__.py` | none | **Out of scope** (module system). |

## GST report structure

`NZ_GST_REPORT` in `lib/report.ts` is typed over `lib/report.json`. The XML
sets no sequence, so the recorded values are Odoo's loader `auto_sequence`
counter: report 10, the single column 20, and lines 30-170 in document order
(`account.report.expression` has no sequence field, so expressions do not
consume a number). `hierarchyLevel` records the stored compute with the XML
value winning where declared (the two sections and box 15 declare 0);
otherwise a child is parent + 3 under a level-0 parent and + 2 otherwise.
`foldability` records `_compute_foldability`; because an
`aggregation_formula` shortcut creates an aggregation expression through its
inverse, a line with a shortcut counts as an aggregation line.

Each expression records its verbatim formula and what the formula reads: tax
tag names for `tax_tags` (leading `-` removed), line codes for
`aggregation`, and nothing for the `external` box 13 manual value. The
report references BOX 9, which no tax carries (it is a report-only manual
adjustment tag); every other referenced tag comes from the tax bundle.

## Verified versus unknown

Verified by `packages/addon-l10n-nz/tests/`:

- `bundle.test.ts`: counts, 5-digit unique account codes, reconcile and
  non-trade rows, tax group/fiscal position rows, tax sequence/amount
  text/type/group, the four repartition lines per tax in Odoo order, `\|\|`
  tag splitting, fiscal-position and original-tax links, and every referenced
  account/group/position/tax xmlid.
- `template-defaults.test.ts`: every default of `template_nz.py` with its
  xmlid target, target resolution against the bundle, and fail-closed errors
  for a missing account, tax or country.
- `report.test.ts`: header and column, 15 lines and 7 expressions, sequence,
  hierarchy, foldability, verbatim aggregation formulas, expression engines
  and references, parent/reference integrity, and the tag-reference set.
- `invoice-report.test.ts`: all four template/fiscal-country combinations.
- `data.test.ts`: the activated currencies and the v1.2 label round trip.

Unknown or not implemented:

- Chart template application, account/tax/group/position creation, tax tag
  creation, currency activation and migration SQL: all ORM and database work.
- Report engine evaluation (the box arithmetic is recorded as formulas, not
  executed), PDF/XLSX export and the report UI.
- Translations other than the en_US source strings, and any field the pinned
  data files do not set (they keep Odoo's defaults, no parity is claimed).

Evidence: `odoo-old/addons/l10n_nz` at commit `67611077d3ee` (models, data,
migrations, views, demo), `odoo-old/odoo/tools/convert.py`,
`odoo-old/addons/account/models/account_report.py`, and the tests under
`packages/addon-l10n-nz/tests/`.
