# Netherlands localization behavior

`packages/addon-l10n-nl` ports the pure, DB-free part of Odoo 20's
`l10n_nl` accounting localization (odoo-old @67611077d3ee). The public entry
point is `packages/addon-l10n-nl/index.ts`; `lib/` is private. The package is
pure data and functions: it declares no database schema, opens no connection
and loads no Odoo records. Unlike the Vietnam, China, UK and US packages it has
no loader, so no created-row counts are claimed; the ORM loading of the same
data remains future work. The workspace package is listed in `bun.lock`, and
`.dependency-cruiser.cjs` puts it in Tier 1 because it imports no addon (the
same tier as the other localization addons without addon dependencies).

## Chart data

The chart template data files are carried as generated data in
`lib/bundle.json`, typed and exported by `lib/bundle.ts`:

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `data/template/account.account-nl.csv` (350 rows) | `NL_ACCOUNTS` | **Ported** as data: key, translated name, code, account type, tag xmlids, reconcile and non-trade. The ORM create/update is out of scope. |
| `data/template/account.tax.group-nl.csv` (3 groups) | `NL_TAX_GROUPS` | **Ported** as data. No `preceding_subtotal` column exists. |
| `data/template/account.tax-nl.csv` (31 taxes, 144 repartition lines) | `NL_TAXES` | **Ported** as data: rates, groups, fiscal positions, original taxes, UBL/CII category and exemption codes, repartition types/document types/factors/tag names/accounts. `useInTaxClosing` is Odoo's compute (`account_tax.py:5256-5262`) applied to each line. The ORM loading is out of scope. |
| `data/template/account.fiscal.position-nl.csv` (6 positions, 15 account mappings) | `NL_FISCAL_POSITIONS` | **Ported** as data, including the continuation rows' account mappings. |
| `data/account_account_tag.xml` (48 tags) | `NL_ACCOUNT_TAGS` | **Ported** as data: xmlid, translated names, applicability, country and active flag. |
| `data/res_country_group.xml` | `NL_COUNTRY_GROUP` | **Ported** as data: mainland_nl (base.nl minus the three BES states). |

Cross-references are checked by `generate/bundle.ts`: every account tag, tax
group, fiscal position, original tax, repartition account and fiscal-position
account mapping resolves, and every tax CSV tag name is created by the tax
report (the six report-only tags `1d (omzet)`, `1d (BTW)`, `1e (BTW)`,
`5d (BTW)`, `5e (BTW)` and `5f (BTW)` have no tax repartition line).

## Chart-template defaults and hooks

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_nl_template_data` | `models/template_nl.py:9-13` | `nlChartTemplateDefaults` `codeDigits` | **Ported**: code_digits is '6'. |
| `_get_nl_res_company` | `models/template_nl.py:15-41` | `nlChartTemplateDefaults` `company` | **Ported** as a mapping of 21 Odoo field names to literal values or typed refs. Odoo keys it by `self.env.company.id`; the caller applies it to the company being loaded. |
| `_get_nl_account_account` | `models/template_nl.py:43-50` | `nlChartTemplateDefaults` `accounts` | **Ported**: account 3001 gets stock expense 7000 and stock variation 7090. |
| `_post_load_data` | `models/account_chart_template.py:9-14` | `nlPostLoadCashTagFields` | **Ported** as a pure decision: template 'nl' with a found cash tag returns the suspense and transfer company fields; otherwise none. Adding the tag to the two recordsets is the caller's write. |
| `_prepare_liquidity_account_vals` | `models/account_journal.py:9-20` | `nlLiquidityAccountVals` | **Ported**: for fiscal country NL, append the `(4, tag)` command to `tag_ids` (creating the list when absent); otherwise return the values unchanged. |
| `res.company` fields | `models/res_company.py:9-11` | `nlChartTemplateDefaults` company refs | **Out of scope** as storage: the rounding-difference many2ones are modelled only as default targets, and `l10n_nl_sbr_ob_nummer` is the related partner field handled below. |
| migrations (3.1, 3.3, 3.4, 9.0.2.0) | `migrations/**` | none | **Out of scope**: ORM/SQL upgrade scripts, not chart behavior. |
| settings view | `views/res_config_settings_view.xml` | none | **Out of scope**: view inheritance and its `country_code != 'NL'` visibility expression. |
| demo company | `demo/demo_company.xml` | none | **Out of scope**: demo records and `try_loading` calls. |

## Partner identifiers, VAT and RSIN

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_nl_sbr_ob_nummer` | `l10n_nl/models/res_partner.py:11-14` | `nlSbrObNumber` | **Ported**: reads `NL_OB` from the additional-identifiers JSON, null when absent. |
| `_inverse_l10n_nl_sbr_ob_nummer` | `l10n_nl/models/res_partner.py:16-18` | `setNlSbrObNumber` | **Ported** through the relevant part of `_set_additional_identifier` (base `res_partner.py:1707-1723`): normalized value stored, empty/void removes the key, other keys preserved. NL_OB has no validator and no deduced siblings. |
| `_compute_available_additional_identifiers_metadata` | `l10n_nl/models/res_partner.py:20-31` | `nlObPlaceholderMetadata` | **Ported**: when NL_OB is offered and a VAT exists, its placeholder becomes `get_non_prefixed_identifier('NL', vat)`; an empty result leaves the metadata unchanged. |
| `get_non_prefixed_identifier` | `odoo/tools/partner_identifiers.py:1060-1064` | `nlVatWithoutPrefix` | **Ported** for the NL prefix (idempotent when the value has no NL prefix). |
| `normalize_identifier` / `is_identifier_void` | `odoo/tools/partner_identifiers.py:1068-1078` | `normalizeNlIdentifier` | **Ported**: the void placeholders become null, other values are trimmed. |
| NL metadata entries | `partner_identifiers.py:341-349` and `:818-846` | `NL_TIN_METADATA`, `NL_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported** without lazy translations: scheme, sequence, label, placeholder, category and countries only. |
| `nl_kvk_validate`, `nl_oin_validate` | `odoo/tools/partner_identifier_validation.py:12-57` | `validateNlIdentifier` | **Ported**: non-digits removed, then exactly 8 digits (KVK) or 20 digits (OIN); NL_OB only normalizes. |
| NL VAT checksum | `res_partner.py:1601-1626` eu_vat fallback | `validateNlIdentifier('NL_VAT', ...)` | **Gap**: Odoo falls back to `stdnum.eu.vat` for VAT-like additional identifiers. That check is outside the addon and is not ported; the function normalizes the value only. The demo VAT `NL219987701B73` is not checksum-verified. |
| RSIN validation | none in the pinned tree | none | **Out of scope**: Odoo 20 has no RSIN validator in `l10n_nl` or `odoo/tools`. The 9-digit RSIN / 11-test is not invented here. |

## Tax report structure

`lib/report-bundle.json` carries `account_tax_report_data.xml`, typed by
`lib/report-types.ts` and exported as `NL_TAX_REPORT` from `lib/report.ts`.
It is data, not an engine: no formula is evaluated and no `account.report` row
is written.

| XML records | Count | Representation |
| --- | --- | --- |
| `account.report` | 1 | Header: name en/nl/de, root report xmlid, country NL, allow foreign VAT, availability condition, integer rounding DOWN |
| `account.report.column` | 2 | Base and Tax, with expression labels |
| `account.report.line` | 26 | Code, name en/nl/de, hierarchy level, sequence, foldability, expressions, children |
| `account.report.expression` | 36 | Label, engine and verbatim formula (25 `tax_tags`, 11 `aggregation`) |

`sequence` reproduces Odoo's XML `auto_sequence` counter (report 0,
columns 10/20, lines 30-630). `hierarchyLevel` and `foldability` are Odoo's
computes for this data: the five section roots are written with level 0, their
children compute to 3, the grandchildren of 3b to 5, and the three lines whose
only expressions are aggregations (5a, 5c, 5g) are `never_unfolded`.

Helpers: `flattenNlTaxReportLines`, `nlTaxReportLine`, `nlTaxTagExpressions`
and `nlAggregationTerms`; `parseNlTaxTagFormula` and
`parseNlAggregationFormula` expose the two formula grammars.

## Export decisions

`l10n_nl` contains no export code. It depends on `account_edi_ubl_cii`, whose
NLCIUS format is already ported in `packages/addon-account-edi-ubl-cii`
(`lib/partner.ts`: `nlcius: { countries: ['NL'], onPeppol: true }`;
`lib/filenames.ts`: the NLCIUS customization id and filename). This package
carries the tax CSV's `ubl_cii_tax_category_code` and
`ubl_cii_tax_exemption_reason_code` per tax, but not the NLCIUS XML builder.

## Domain/context builders

The addon has no domain or context builder beyond the settings view's
`country_code != 'NL'` visibility expression, which is **Out of scope** with
views. Fiscal-position application is data (country group and tax links), not
a domain.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-nl/tests/` (34 tests, 686
expects): pinned bundle counts and provenance; the unquoted CSV enum on account
1205; translated names; one tax's full repartition shape, negative factor lines
and original taxes; all 11 inactive tags; fiscal-position sequences and account
mappings; the country group; report counts, header, line order, sequences,
hierarchy levels, foldability, tag formulas, aggregation terms and the tax
CSV-to-report tag closure; every chart-template default with its target; and
the partner-identifier normalization, KVK/OIN validation, OB compute/inverse,
VAT prefix strip and placeholder rewrite.

Unknown or not implemented:

- ORM loading of any of this data, and therefore created-row counts.
- The report engine: formula evaluation, rendering, PDF/XLSX export and UI.
- Translation resolution (the @nl/@de suffixes are carried verbatim).
- The eu_vat checksum fallback for NL VAT values.
- The behavior of the migration scripts and the settings view.

Evidence: `odoo-old/addons/l10n_nl` at 67611077d3ee,
`odoo-old/odoo/tools/partner_identifiers.py`,
`odoo-old/odoo/tools/partner_identifier_validation.py`,
`odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/addons/account/models/account_report.py`, and the tests under
`packages/addon-l10n-nl/tests/`.
