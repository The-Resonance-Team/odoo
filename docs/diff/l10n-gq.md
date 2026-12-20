# Equatorial Guinea localization behavior

## Scope

`packages/addon-l10n-gq` ports the pure, DB-free part of Odoo 20's
`l10n_gq` addon. The public entry point is `packages/addon-l10n-gq/index.ts`;
`lib/` stays private. The addon has no Python business logic beyond chart
template hooks: two `account.chart.template` subclasses set chart metadata and
company defaults and delegate accounts to `l10n_syscohada`
(`models/template_gq.py`, `models/template_gq_syscebnl.py`). Everything else it
ships is data: tax groups, taxes with their repartition lines, fiscal
positions, and the VAT report.

Ported: the chart template defaults as data (`gqChartTemplateDefaults`), the
two CSV tax bundles (`GQ_BUNDLE`, `GQ_SYSCEBNL_BUNDLE`) and the VAT report
structure (`GQ_TAX_REPORT`). Not ported: ORM loading, the parent
`l10n_syscohada` chart (no package in this repo), views, menus, the report
engine and rendering, i18n `.po` translations, and any database rows. The
package has no runtime dependency and no loader; it is pure data and pure
functions.

### Method mapping

Status is per method, not general parity.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_gq_template_data` | `template_gq.py:8-14` | `gqChartTemplateDefaults('gq')` (`name`, `parent`, `codeDigits`) | **Ported** as data. The `_()` translation is not ported. |
| `_get_gq_res_company` | `template_gq.py:16-26` | `gqChartTemplateDefaults('gq').company` | **Ported** as data. Odoo keys the mapping by the loaded company id and writes it; the caller owns the id and the write. The parent `_get_syscohada_res_company` values are a gap (parent chart not ported). |
| `_get_gq_account_account` | `template_gq.py:28-30` | `gqChartTemplateDefaults('gq').accounts` | **Gap**: the rows belong to `l10n_syscohada`, which is not ported. The recorded source says which file `_parse_csv` would read. |
| `_get_gq_syscebnl_template_data` | `template_gq_syscebnl.py:8-14` | `gqChartTemplateDefaults('gq_syscebnl')` | **Ported** as data (same translation caveat). |
| `_get_gq_syscebnl_res_company` | `template_gq_syscebnl.py:16-26` | `gqChartTemplateDefaults('gq_syscebnl').company` | **Ported** as data; parent values are a gap as above. |
| `_get_gq_syscebnl_account_account` | `template_gq_syscebnl.py:28-30` | `gqChartTemplateDefaults('gq_syscebnl').accounts` | **Gap**, same reason. |
| `l10n_gq` template CSVs | `data/template/*.csv` | `GQ_BUNDLE`, `GQ_SYSCEBNL_BUNDLE` | **Ported** as data; ORM creation is out of scope. |
| `account_tax_report_gq` | `data/account_tax_report_data.xml` | `GQ_TAX_REPORT` | **Ported** structure; the engine, rendering and export are not built. |

### Chart template defaults

Both templates set `code_digits = '6'` and a parent chart
(`syscohada` / `syscebnl`). The company mapping sets the fiscal country to
`base.gq` and the default sale and purchase taxes (`tva_sale_15` /
`tva_purchase_15` for companies, `syscebnl_tva_sale_15` /
`syscebnl_tva_purchase_15` for associations).

`_parse_csv` (`chart_template.py:1346-1401`) walks the parent chain in
reverse and opens every existing file of the given module. For
`_parse_csv('gq', 'account.account', module='l10n_syscohada')` that is
`['syscohada', 'gq']`: `account.account-syscohada.csv` exists and
`account.account-gq.csv` does not, so the result is the SYSCOHADA chart.
`gq_syscebnl` resolves to `account.account-syscebnl.csv` the same way. The
defaults are fail-closed: a tax or country xmlid missing from the bundle
throws `GqPortError('unknown_template_default_target')` instead of becoming a
dangling default.

### Tax bundle

Generated once from the pinned CSVs by `generate/bundle.ts` into
`lib/bundle.json` (typed by `lib/bundle.ts`). Counts are asserted by the
generator and by `tests/bundle.test.ts`, per template:

| Row kind | Count |
| --- | --- |
| `account.tax.group` | 4 (`tax_group_0/6/15/30`; Spanish names from `name@es`) |
| `account.tax` | 10 (6 at 6/15/30%, 4 zero-rate: export, import, two exempt) |
| `account.tax.repartition.line` | 40 (base/tax for invoice and refund on each tax) |
| Distinct repartition tag names | 12 |
| `account.fiscal.position` | 2 (National on `base.gq`, International without country) |
| Tax-to-fiscal-position links | 10 |
| Tax alternatives (`original_tax_ids`) | 6 (3 export, 3 import) |

The CSV leaves `amount_type` empty on the zero-rate taxes; Odoo's field
default is `percent` (`account_tax.py:75`), so every tax is recorded as
percent. Amounts are exact CSV decimal text. `tax_group.country_id` is not a
CSV column: it is computed from the company fiscal country
(`account_tax.py:48-51`), recorded as `GQ`. Repartition accounts
(`pcg_4431`, `pcg_4452`, `syscebnl_443`, `syscebnl_445`) are
`l10n_syscohada` chart xmlids that this package does not create.

### VAT report structure

Transcribed from `account_tax_report_data.xml` (226 lines) into
`lib/report.ts`, `lib/report-types.ts` and `lib/report-lines.ts`:

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `GQ_TAX_REPORT` header (name en/es, country ref, root report ref, `allow_foreign_vat`, availability condition) |
| `account.report.column` | 2 | `columns` (Base, Tax; monetary) |
| `account.report.line` | 13 | `lines` (code, name en/es, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 20 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets no sequence, so the recorded values are Odoo's XML-loader
`auto_sequence` counter (`convert.py:473, :628, :662-666`): report 10,
columns 20-30, lines 40-160 in depth-first document order. The XML writes
`hierarchy_level` 0 on the three top-level lines; children get
`_compute_hierarchy_level` (`account_report.py:468-475`) = 3. Foldability is
`_compute_foldability` (`account_report.py:490-502`): 11 always-unfolded and
2 never-unfolded (`GQ_VAT_CREDIT`, `GQ_VAT_TO_PAY`). The two net lines carry
`if_above(EUR(0))` subformulas. Of the 13 tax tag names the expressions read,
12 are created by the tax CSVs; `import_tax` (`GQ_IMPORT.tax`) is not, because
the import tax's tax repartition line has no tag in the CSV.

### Status

| Area | Status |
| --- | --- |
| Chart template metadata and company defaults | **Ported** as data |
| Parent chart values and account rows | **Gap**: `l10n_syscohada` is not ported |
| Tax/group/fiscal-position data | **Ported** as data; database loading is out of scope |
| VAT report structure and formulas | **Ported** structure, counts pinned by tests |
| Report engine, PDF/XLSX export, UI | **Not built / unknown** |
| Odoo fields the XML does not set (report defaults, translations) | **Unknown**: no parity claimed |
| i18n `.po` translations | **Out of scope** |

Evidence: `odoo-old/addons/l10n_gq` at commit `67611077d3ee`,
`odoo-old/addons/l10n_syscohada/data/template/`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-gq/tests/`.
