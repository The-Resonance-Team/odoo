# South Africa localization behavior

`packages/addon-l10n-za` ports the pure parts of Odoo 20's `l10n_za`.
The public entry point is `packages/addon-l10n-za/index.ts`; the
implementation under `lib/` stays private. The addon is one Python file
(`models/template_za.py`, 39 lines) plus chart-template CSV data, a tag CSV
and one tax-report XML; nothing here writes to a database.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo source values by the package tests.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_za_template_data` | `l10n_za/models/template_za.py:10-14` | `zaChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'6'`; every account code in the ZA CSV is six digits. |
| `_get_za_res_company` | `l10n_za/models/template_za.py:16-37` | `zaChartTemplateDefaults().company` | **Ported, verified**: all 17 values (1 boolean, 3 code prefixes, 12 account references, 2 tax references) are pinned with their xmlid targets. The mapping is pure data; the write to `res.company` is not ported. |
| chart-template loading (`try_loading`, CSV parsing, xmlid creation, delayed company write) | `account/models/chart_template.py` | none | **Out of scope**: ORM and database loading. |
| `account.account` template rows | `l10n_za/data/template/account.account-za.csv` | `ZA_ACCOUNTS` | **Ported as data**: 119 rows (xmlid, name, code, account type, reconcile). |
| `account.tax.group` template rows | `l10n_za/data/template/account.tax.group-za.csv` | `ZA_TAX_GROUPS` | **Ported as data**: 2 rows (VAT 0%, VAT 15%), both on country ZA. |
| `account.tax` template rows | `l10n_za/data/template/account.tax-za.csv` | `ZA_TAXES` | **Ported as data**: 16 taxes, all percent, 64 repartition lines, exact CSV decimal amounts, group and account references, tag names. |
| `account.account.tag` rows | `l10n_za/data/account.account.tag.csv` | `ZA_TAG_NAMES` | **Ported as data**: 16 standalone tax tags (ST1..PT18). Nothing in the tax CSV or the report references them; they are carried verbatim because the module declares them. |
| tax report records | `l10n_za/data/account_tax_report_data.xml` | `ZA_TAX_REPORT` | **Ported as structure**: 1 report, 1 column, 28 lines, 21 expressions, 7 aggregation shortcuts, with loader sequences, hierarchy levels, foldability and formula references. The report engine, rendering and exports are not built. |
| demo company | `l10n_za/demo/demo_company.xml` | none | **Out of scope**: demo ORM records and a chart-template call. |
| manifest metadata | `l10n_za/__manifest__.py` | none | **Out of scope**: module metadata, not behavior. |

### Chart template defaults

`zaChartTemplateDefaults` in `lib/template-defaults.ts` returns
`{ codeDigits, company }`. Keys are target field names (the camelCase of the
Odoo field); values are literals or `{ kind: 'ref', model, xmlid }`.
Odoo keys `_get_za_res_company` by `self.env.company.id`; the mapping targets
the company being loaded, so the id is the caller's.

The function is fail-closed: a default pointing at an xmlid the ZA bundle does
not contain throws `ZaTemplateError` with code
`unknown_template_default_target` instead of returning a dangling reference.
`base.za` is evidenced by the tax groups' country (they reference
`base.za`), since there is no country bundle row.

Not modelled: the `res.company` write itself, the default sale/purchase tax
type constraint (`account/models/company.py:455-460`), and translations.

### Template data

`lib/bundle.json` is generated deployment data; `lib/bundle.ts` is its typed
surface. Provenance counts (pinned `odoo-old` Odoo 20 commit
`67611077d3ee`):

| Source | Rows | Notes |
| --- | --- | --- |
| `account.account-za.csv` | 119 | xmlid equals the six-digit code |
| `account.tax.group-za.csv` | 2 | VAT 0% / VAT 15% |
| `account.tax-za.csv` | 16 taxes, 64 repartition lines | 4 lines per tax: base/tax x invoice/refund |
| `account.account.tag.csv` | 16 | standalone ST/PT tags |

The 16 taxes reference 21 distinct tag names across their repartition lines,
exactly the 21 tag names created by the report's `tax_tags` expressions.
Sale tax lines post to `200060` (Sales Tax Control) and purchase tax lines to
`100060` (Purchase Tax Control) wherever a repartition line has an account.

Not modelled: creating the rows, external identifiers, company links, tax
repartition-line rows, and the ORM defaults the CSV leaves empty
(`amount_type` percent, sequence 1, active true, ...).

### VAT tax report structure

`lib/report-bundle.json` is generated deployment data; `lib/report.ts` types
it as `ZA_TAX_REPORT`. Represented:

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | header: name, country `base.za`, root `account.generic_tax_report`, `allow_foreign_vat`, availability `country` |
| `account.report.column` | 1 | `Balance`, expression label `balance`, figure type `monetary` (model default) |
| `account.report.line` | 28 | code, name, hierarchy level, parent, sequence, foldability, aggregation formula, references |
| `account.report.expression` | 21 | label, engine `tax_tags`, verbatim formula, date scope, tag reference |
| `aggregation_formula` shortcuts | 7 | kept verbatim on the line; their line-code references are recorded |

The XML sets no sequence: values are Odoo's XML-loader `auto_sequence` counter
(shared across records of models with a sequence field), so the report is 10,
the column 20 and the lines 30-300. Hierarchy level is the XML value when
given (the root is 0), else `_compute_hierarchy_level`. Foldability is
`_compute_foldability`'s final state: 26 lines `always_unfolded` and the 2
aggregation-only lines `[6]` and `[8]` `never_unfolded`. References follow
`_get_tax_tags_domain` (tag name without the leading `-`) and
`_get_aggregation_terms_details` (`line_code.expression_label` terms).

Not implemented: the inverse that creates an `account.report.expression` row
for each `aggregation_formula` shortcut, the report engine (formula
evaluation, rendering), PDF/XLSX export, the UI, and the report option/filter
fields the XML does not set (their computed defaults depend on the root
report, `account_report.py:234-251`).

### Absent from the reference addon

`l10n_za` has no tax id / fiscal code validation, no partner or company
country helpers, no export decisions and no domain/context builders; a
repository-wide search for South Africa code finds only this addon. There is
therefore nothing to port for those categories, and none is claimed. (Odoo 20
does not ship a ZA VAT-number check in the pinned tree.)

### Evidence

`odoo-old/addons/l10n_za/` (manifest, `models/template_za.py`, `data/`,
`demo/`), `odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-za/tests/`.
