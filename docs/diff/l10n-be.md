# Belgium localization behavior

`packages/addon-l10n-be` ports the pure, DB-free behavior of Odoo 20's
`l10n_be` addon (pinned at `odoo-old/addons/l10n_be`, commit
67611077d3ee). The public entry point is `packages/addon-l10n-be/index.ts`;
everything under `lib/` stays private. There is no loader in this package:
the chart data and report structure are typed data, and the decisions are
plain functions over field values, so no database or endpoint behavior is
claimed.

Status is per method, not general parity. "Ported, verified" means the listed
cases are checked against the Odoo method's output; "Ported, data" means the
generated bundle pins the source row counts; "Gap" is behavior the Odoo module
has that this slice does not; "Out of scope" is not ported at all.

## Chart-template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_be_template_data` | `template_be.py:15-21` | `beTemplateMetadata('be')` | **Ported, verified**: name Base, `code_digits` 6, `visible` false, no parent. |
| `_get_be_res_company` | `template_be.py:23-46` | `beCompanyDefaults('be')` | **Ported, verified**: all 22 field defaults pinned, including the tax, fiscal-position and account xmlid targets. |
| `_get_be_account_journal` | `template_be.py:48-54` | `beJournalDefaults` | **Ported, verified**: sale and purchase keep separate refund sequences. |
| `_get_be_reconcile_model` | `template_be.py:56-76` | `beReconcileModelDefaults` | **Ported, verified**: the cash-discount model with its a653 line and fr/nl/de names. |
| `_get_bank_fees_reco_account` | `template_be.py:78-82` | `BE_BANK_FEES_RECONCILIATION_ACCOUNT_XMLID` | **Ported** as the Belgian preference `a6560`; the `super()` fallback is the base module's, not this one's. |
| `_load` (cash-rounding reset branch) | `template_be.py:84-96` | `beCashRoundingResetPlan` | **Ported, verified**: only be_comp/be_asso, only when the rounding exists with a profit or loss account, and then both are cleared. |
| `_post_load_data` | `template_be.py:98-104` | `bePostLoadNonDeductibleAccount` | **Ported, verified**: a416 only for be_comp/be_asso; the caller resolves the two xmlids. |
| `_get_be_account_account` | `template_be.py:100-124` | `beAccountDefaults` | **Ported, verified**: 22 accounts, depreciation/expense pairs and the a300 stock links. |
| `_get_be_comp_account_cash_rounding` | `template_be_comp.py:9-27` | `beCashRoundingDefault('be_comp')` | **Ported, verified**: 0.05 HALF-UP add-invoice-line rounding, a743/a643. |
| `_get_be_comp_template_data` | `template_be_comp.py:30-37` | `beTemplateMetadata('be_comp')` | **Ported, verified**: Companies, parent be, sequence 0. |
| `_get_be_comp_res_company` | `template_be_comp.py:39-49` | `beCompanyDefaults('be_comp')` | **Ported, verified**: fiscal country and the three prefixes only. |
| `_get_be_asso_account_cash_rounding` | `template_be_asso.py:9-27` | `beCashRoundingDefault('be_asso')` | **Ported, verified**: a743/a644. |
| `_get_be_asso_template_data` | `template_be_asso.py:30-36` | `beTemplateMetadata('be_asso')` | **Ported, verified**: Associations and Foundations, parent be. |
| `_get_be_asso_res_company` | `template_be_asso.py:38-48` | `beCompanyDefaults('be_asso')` | **Ported, verified**: same four fields as be_comp. |

`beChartTemplateDefaults(template)` bundles metadata, company, journal and
account defaults and fails closed: an xmlid the bundle does not contain
raises `BeDataError('unknown_template_default_target')` instead of becoming a
dangling reference. Keys are Odoo field names, not Prisma columns, because no
persistence layer is ported.

## Structured communication (OGM-VCS)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_invoice_reference_be_partner` | `account_move.py:20-35` | `invoiceReferenceForPartner` | **Ported, verified**: Odoo's `food buyer 654` example, the partner-id fallback, and last-ten-digits truncation. |
| `_get_invoice_reference_be_invoice` | `account_move.py:37-50` | `invoiceReferenceForInvoice` | **Ported, verified**: Odoo's id-654 example, the no-truncation difference from the partner branch, the 0 → 97 check number, and bigint ids. |

The mod-97 check is exercised as a property: for every test id the last two
digits equal the first ten digits modulo 97, with a zero remainder reported as
97. The formatting is `+++xxx/xxxx/xxxxCC+++`.

## VAT-disabled toggle

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_vat_disabled_tax` | `res_company.py:21-25` | `beDefaultVatDisabledTaxXmlid` | **Ported, verified**: `attn_VAT-OUT-00-NA-S` for a BE fiscal country, `null` (defer to `super`) otherwise. |
| `_inverse_vat_disabled` filter | `res_company.py:29` | `beVatDisabledApplies` | **Ported, verified**: requires the availability flag, BE and a chart template. |
| `_inverse_vat_disabled` tax grouping | `res_company.py:50-60` | `beVatDisabledTaxReplacements` | **Ported, verified**: groups purchase taxes by amount 21/12/6/0 excluding the four ND taxes, empty group when absent. |
| `_inverse_vat_disabled` writes | `res_company.py:27-67` | `beVatDisabledPlan` | **Ported, verified**: fiscal-position toggles, receipt position and default purchase tax per flag value, ND taxes active. |
| `_get_or_create_chart_template_record` | `res_company.py:17-28` | none | **Gap**: creating or finding chart-template records is ORM work; the plan assumes the records exist. |

## Selections

| Odoo 20 declaration | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `invoice_reference_model` selection add `be` | `account_journal.py:7-12` | `BE_INVOICE_REFERENCE_MODEL`, `BE_INVOICE_REFERENCE_MODEL_LABEL`, `beInvoiceReferenceModelOnDelete` | **Ported, verified**: label and the ondelete fallback to `odoo`. |
| `tax_scope` selection add `merch`/`invest` | `account_tax.py:4-9` | `BE_TAX_SCOPES` | **Ported, verified**: Merchandise and Investment labels. |

## Chart data bundle

`lib/bundle.json` is generated by `generate/bundle.ts` from the template
CSVs; `lib/bundle.ts` is its typed surface.

| Source CSV | Rows | Rewrite representation |
| --- | --- | --- |
| `account.account-be.csv` / `-be_comp.csv` / `-be_asso.csv` | 429 / 68 / 43 | `BE_ACCOUNTS` (name translations, code, type, tags, reconcile, non-trade, tax ids, depreciation model, vehicle flag); `beTemplateAccounts` loads the parent rows for a child template (497 / 472) |
| `account.tax.group-be.csv` | 4 | `BE_TAX_GROUPS` (VAT 21/12/6/0, BE, POS labels A-D) |
| `account.tax-be.csv` | 92 taxes, 452 repartition lines, 508 tag references | `BE_TAXES` |
| `account.fiscal.position-be.csv` | 7 positions, 6 account mappings | `BE_FISCAL_POSITIONS` |
| `account.depreciation.model-be.csv` | 6 | `BE_DEPRECIATION_MODELS` |

Loading these rows into the database is **out of scope**: there is no loader,
and the ORM create/write/ref semantics are the Gap. The generator asserts
cross-file references (tax groups, fiscal positions, original taxes,
repartition accounts, account tax ids, depreciation models, fiscal-position
mappings) so the bundle has no dangling xmlid.

## VAT Return tax report structure

`lib/report-bundle.json` is generated by `generate/report.ts` from
`data/account_tax_report_data.xml`; `BE_TAX_REPORT` in `lib/report.ts` is its
typed surface.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `BE_TAX_REPORT` header (name en/fr/nl/de, country and root report refs, foreign VAT, availability, sequence 10) |
| `account.report.column` | 1 | `columns` (balance, monetary, sequence 20) |
| `account.report.line` | 41 | `lines` (code, name translations, hierarchy level, parent, sequence 30-430, foldability) |
| `account.report.expression` | 56 XML + 2 shortcut-created | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets no sequence, so the recorded values are Odoo's XML-loader
`auto_sequence` counter. Foldability is the explicit XML value (c46, c48) or
Odoo's `_compute_foldability` result. The `aggregation_formula` shortcut on
c46/c48 creates a balance expression with no XML id, represented with
`xmlid: null`. Each expression records what its formula reads: 30 tax tag
names (29 are carried by the tax bundle; `61` has no tax repartition tag in
this addon) and 20 report line codes.

The report engine (formula evaluation, rendering, PDF/XLSX export and UI) is
**not built**, so report evaluation behavior is Unknown. Database rows for the
report are **out of scope** (no loader).

## Not present in the pinned addon

The generic port checklist also names VAT number validation, partner/company
country helpers, Intrastat/export decisions and domain/context builders. The
pinned `l10n_be` addon contains none of these beyond the selections and the
fiscal-position data above: there is no `res_partner` model, no VAT check, no
Intrastat code and no domain or context builder. They are **out of scope** for
this port rather than silently invented.

Other parts of the addon are out of scope as well: `data/l10n_be_sequence_data.xml`
(sequences), `data/menuitem_data.xml` (UI), `demo/` (demo company data) and
`i18n/*.po` (translations; the data files' own `@fr`/`@nl`/`@de` values are
kept).

## Registration

`addon-l10n-be` is declared in `ADDON_TIERS` tier 5 of
`.dependency-cruiser.cjs`, above `addon-account` (tier 3) and
`addon-account-edi-ubl-cii` (tier 4), the two modules the Odoo addon depends
on, even though this port imports no addon package. The repository has no
root tsconfig with project references, so no tsconfig reference is added.

Evidence: `odoo-old/addons/l10n_be/` at commit 67611077d3ee (models, data
templates, tax report XML), `odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`, and the tests under
`packages/addon-l10n-be/tests/`.
