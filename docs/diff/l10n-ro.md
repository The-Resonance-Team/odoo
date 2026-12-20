# Romania localization behavior

`packages/addon-l10n-ro` ports the pure part of Odoo 20's `l10n_ro`
(addons/l10n_ro at commit 67611077d3ee). The public entry point is
`packages/addon-l10n-ro/index.ts`; the deployment data (`lib/bundle.json`,
`lib/report-bundle.json`) and its typed surfaces stay private behind it.
The port is data and pure functions only: no ORM, no database, no views and
no report engine. Recordsets, chart loading into PostgreSQL, the partner
view, the demo company and the migration SQL are not ported, so no database
or endpoint behavior is claimed.

The template data is carried verbatim as generated bundles:
579 accounts, 18 tax groups, 9 fiscal positions, 75 percent taxes with 340
repartition lines and 41 distinct repartition tag names, plus the D300 VAT
report (1 column, 84 lines, 84 expressions). `generate/bundle.ts` and
`generate/report.ts` regenerate them from the pinned source and assert every
count; they never run at package runtime.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method/data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ro_template_data` | `l10n_ro/models/template_ro.py:9-13` | `roChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'6'`. |
| account code normalization | `account/models/chart_template.py:548-553`, `:898-900` | `roAccountCode` | **Ported, verified**: `f'{code:<0{code_digits}}'` pads on the right with zeros (`'1011'` → `'101100'`), and longer codes are unchanged. The `active` guard has no RO input (the CSV has no `active` column). |
| `_get_ro_res_company` | `l10n_ro/models/template_ro.py:15-37` | `roChartTemplateDefaults().company` | **Ported**, all 17 fields as typed values (refs by xmlid). Applying them to res.company is not ported. |
| `_get_ro_reconcile_model` | `l10n_ro/models/template_ro.py:39-119` | `roChartTemplateDefaults().reconcileModels` | **Ported**, 7 models with their `Command.create` line (`amount_type` percentage, amount 100, label). ORM creation is not ported. |
| `_get_ro_account_account` | `l10n_ro/models/template_ro.py:121-128` | `roChartTemplateDefaults().accounts` | **Ported**: `pcg_301` → stock expense `pcg_601`, stock variation `pcg_603`. |
| `account.account-ro.csv` | `l10n_ro/data/template/` | `RO_ACCOUNTS` | **Ported**: 579 rows, unique xmlids and codes, en/ro names. |
| `account.tax.group-ro.csv` | `l10n_ro/data/template/` | `RO_TAX_GROUPS` | **Ported**: 18 groups, all `base.ro`. |
| `account.fiscal.position-ro.csv` | `l10n_ro/data/template/` | `RO_FISCAL_POSITIONS` | **Ported**: 9 positions with sequence, auto-apply, VAT-required, country and country group. |
| `account.tax-ro.csv` | `l10n_ro/data/template/` | `RO_TAXES`, `RO_TAG_NAMES` | **Ported**: 75 taxes, 340 repartition lines, 41 tag names, 168 alternative links, 109 fiscal-position links. Tax tags keep Odoo's `||` split. |
| `map_tax` over the RO data | `account/models/partner.py:161-178` via `@odoo/pkg-tax/fiscal-position` | `roMapTaxes` | **Ported, verified**: the RO template declares no `account.fiscal.position.tax` lines, so only the fallback branch runs (keep a tax that lists the position, drop it otherwise; first occurrence kept). Counts: 31 taxes for the national regime, 7 for the reverse-charge regime, 14 for the EU scheme. The "tax with no position" branch has no RO input (every tax lists at least one position) and is covered with a synthetic row. |
| `_commercial_fields` | `l10n_ro/models/res_partner.py:16-18` | `roCommercialFields` | **Ported, verified**: appends `'nrc'` without deduplicating and without mutating the input. |
| `nrc` field | `l10n_ro/models/res_partner.py:20` | `RO_NRC`, `RO_NRC_FIELD` | **Ported** as the field declaration (`NRC`, `Registration number at the Registry of Commerce`). The stored column is a storage concern. |
| `migrate` (1.1 pre-migrate) | `l10n_ro/migrations/1.1/pre-migrate.py:5-20` | `roMigrationTargets` | **Ported** as the two xmlid lists (30 deleted lines, 6 aggregation lines, baza first then tva). The `raise_if_not_found=False` resolution and the two SQL statements are not ported; of the targets, the current report contains only 4 of the 6 aggregation lines and none of the 30 deleted lines. |
| CUI/CNP validation, `_compute_is_company` | `l10n_ro_edi/models/res_partner.py:33-43` (a different addon) | — | **Out of scope**: not in `l10n_ro`; it depends on `stdnum`, VAT identifiers and the EDI addon. No CUI/CNP validator exists in the pinned `l10n_ro` source. |
| e-Factura / SAF-T export decisions | `l10n_ro_edi`, `l10n_ro_edi_stock` (different addons) | — | **Out of scope**: the `l10n_ro` addon in the reference has no e-Factura or SAF-T code. |
| Partner view, demo company | `l10n_ro/views/res_partner_view.xml`, `l10n_ro/demo/demo_company.xml` | — | **Out of scope** (view/demo data, ledger scope). |
| Chart loading into the database | `account/models/chart_template.py` | — | **Gap**: the package exposes the template mapping but has no loader; no rows are written. |
| D300 report rows and engine | `account/models/account_report.py` | `RO_VAT_REPORT` | **Gap**: the structure is represented, but no `account.report` rows are written and no engine evaluates the formulas. |

## D300 VAT report structure

`RO_VAT_REPORT` carries `l10n_ro/data/account_tax_report_data.xml` as
generated data. The XML sets no sequence, so the recorded values are Odoo's
XML-loader `auto_sequence` counter (report 10, column 20, lines 30-860;
`odoo/tools/convert.py:628`, `:662-666`). Foldability is Odoo's
`_compute_foldability` result (78 always unfolded, 6 never unfolded) and
`hierarchyLevel` is `_compute_hierarchy_level` (1, 3 or 5 here).

Each expression records its verbatim formula plus what it reads: 66 tax tag
names for the 66 `tax_tags` expressions (every one of the 41 tags carried by
the tax bundle is read, plus 25 report-only tags), and 65 report line codes
for the 18 `aggregation` expressions created by the `aggregation_formula`
shortcut (the shortcut expression has no XML id; it is stored as
`<line xmlid>_balance`).

## Verified versus unknown

Verified by `packages/addon-l10n-ro/tests/`: the pinned counts; unique
account, tax, group, position, line and expression identities; every xmlid
reference resolving (tax groups, fiscal positions, original taxes,
repartition accounts, aggregation line codes, template defaults); the
repartition order and tags of `tvac_00`, `tvac_21`, `tvad_21`; the tax tag
set being exactly the tax-bundle tags plus 25 report-only tags; the
foldability, hierarchy and sequence rules; the account-code padding; the NRC
list; the `map_tax` fallback; and the migration target lists.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordsets, access rules, company context
  and translations (the bundle keeps Odoo's en/ro text, nothing more).
- Applying the chart template, tax groups, taxes, fiscal positions or report
  rows to a database, and any report rendering or export.
- The account.tax `sequence` interaction with Odoo's tax ordering beyond the
  stored value, and tax computation itself (owned by `@odoo/pkg-tax`).
- Multi-record behavior: each helper is pure and decides one value at a time.

Evidence: `odoo-old/addons/l10n_ro/models/template_ro.py`,
`models/res_partner.py`, `data/template/*.csv`,
`data/account_tax_report_data.xml`, `migrations/1.1/pre-migrate.py`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/partner.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-ro/tests/`.
