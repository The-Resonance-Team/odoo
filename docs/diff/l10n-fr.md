# France localization behavior

`packages/addon-l10n-fr` ports the pure, DB-free behavior of Odoo 20's French
localization from `l10n_fr` and the pure parts of its accounting companion
`l10n_fr_account` (the addon that carries the chart templates, tax report and
FEC export named by the port task). The reference is `odoo-old` at commit
`67611077d3ee`. The public entry point is `packages/addon-l10n-fr/index.ts`;
everything under `lib/` is private.

No ORM, recordset, cursor, SQL execution, view, report rendering, translation
catalog or database write is ported. Odoo methods that decide values are ported
as plain functions returning those values, and the caller keeps the side
effects.

## Country, company and partner helpers

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_france_country_codes` | `l10n_fr/models/res_company.py:22-26` | `FRANCE_COUNTRY_CODES`, `isFranceCountryCode` | **Ported, verified** for the exact 13-code list and order, DOM-TOM membership, Monaco/other countries, empty, null and undefined. |
| `_compute_is_france_country` | `l10n_fr/models/res_company.py:17-20` | `isFrenchCompanyCountry` | **Ported, verified** as the membership decision; the ORM compute/store wiring is out of scope. |
| `_compute_l10n_fr_is_french` | `l10n_fr/models/res_partner.py:14-17` | `isFrenchPartnerCountry` | **Ported, verified** as the membership decision. |
| `_is_accounting_unalterable` | `l10n_fr/models/res_company.py:28-31` | `isAccountingUnalterable` | **Ported, verified** for no VAT/no country, French/DOM countries with and without VAT, VAT without country, and non-French countries. Odoo returns a recordset where this returns a boolean; the truth value is the same. |
| `_create_secure_sequence` | `l10n_fr/models/res_company.py:52-72` | `secureSequenceValues`, `closingSequencePlan` | **Ported, verified** for the exact `ir.sequence` values and the "missing field only" guard. Creating the sequence and writing the id back is **out of scope** (ledger). |
| `fr_and_mc`, `fr_and_mc_and_drom` data | `l10n_fr/data/res_country_data.xml:4-24` | `FR_AND_MC_COUNTRY_GROUP`, `FR_AND_MC_AND_DROM_COUNTRY_GROUP` | **Ported as data**; XML loading is out of scope. |
| `europe_vat_without_mc` data | `l10n_fr_account/data/account_data.xml:15-31` | `EU_VAT_WITHOUT_MONACO_COUNTRY_GROUP` | **Ported as data** (27 countries, 7 excluded states). |
| `_l10n_fr_get_siren_from_vat` | `l10n_fr/models/res_partner.py:19-23` | `sirenFromVat` | **Ported, verified** for the three Odoo test cases, space-only stripping, dotted VAT, whole-match requirement and the unchecked checksum. |
| `l10n_fr_siret` compute/inverse | `l10n_fr_account/models/res_partner.py:7-17` | `siretFromIdentifiers` | **Ported** getter; the inverse JSON write is out of scope. |
| `l10n_fr_siren` compute | `l10n_fr_account/models/res_partner.py:19-23` | `sirenFromIdentifiers` | **Ported, verified** for stored SIREN precedence and SIRET-to-SIREN deduction. |
| `_compute_same_vat_partner_id` | `l10n_fr_account/models/res_partner.py:29-37` | `clearsSameVatPartner` | **Ported, verified** for the four Odoo test scenarios (same/different/missing SIRET, no partner, non-French). The base same-VAT partner search is out of scope. |
| `_get_identifier_fields` | `l10n_fr_account/models/res_partner.py:39-44` | `frIdentifierFields` | **Ported, verified**. |
| `_get_preferred_routing_identifier_vals` | `l10n_fr_account/models/res_partner.py:46-54` | `preferredRoutingIdentifier` | **Ported, verified** for the FR_VAT to FR_CTC (scheme 0225) rewrite and the unchanged cases. |
| `_default_report_footer` | `l10n_fr_account/models/base_document_layout.py:8-14` | `reportFooterSiretSuffix` | **Ported** as the appended suffix; the base footer HTML is not modelled. |
| `_compute_l10n_fr_is_company_french` | `l10n_fr_account/models/account_move.py:19-22` | `isFrenchCompanyCountry` | **Ported** as the membership decision; the record compute is not modelled. |
| `_get_view` shipping-field groups | `l10n_fr_account/models/account_move.py:9-17` | none | **Gap**: view architecture is not built. |
| `_compute_show_delivery_date` | `l10n_fr_account/models/account_move.py:24-29` | none | **Gap**: depends on `account.move` document type, which this package does not model. |

## Identifier validation

Odoo delegates the checks to python-stdnum: `stdnum.fr.siren.is_valid` in the
FEC export (`account_fr_fec_export_wizard.py:10, :93`), `fr_siren.validate` and
`fr_siret.validate` in the FR identifier metadata
(`odoo/tools/partner_identifiers.py:660-680`), and the generic VAT check through
`stdnum.util.get_cc_module` (`base/models/res_partner.py:1512, :1570`).

| Check | Rewrite entry point | Status |
| --- | --- | --- |
| SIREN (9 digits, Luhn) | `isValidSiren` | **Ported, verified** for valid, spaced, wrong-length, wrong-checksum and null values. |
| SIRET (14 digits, Luhn) | `isValidSiret` | **Ported, verified** for valid, spaced, wrong-length and wrong-checksum values. |
| TVA (`FR` + key + SIREN, key formula) | `isValidFrenchVat` | **Ported, verified** for valid upper/lower/spaced forms, wrong key, non-FR, alphanumeric key and empty. |
| Luhn primitive | `passesLuhn` | **Ported, verified**. |

**Gap / unknown:** stdnum's special SIRET rule for La Poste is not ported and
plain Luhn applies; stdnum is a runtime dependency of Odoo and is not vendored
in the pinned tree, so that exception has no source here to verify against.
Odoo's ORM constraint messages and the VAT country dispatch are out of scope.

## Chart template defaults and chart data

Odoo merges a template's data along `_get_parent_template` (`fr` before
`fr_comp` before a DOM template) and updates each record field by field
(`account/models/chart_template.py:847-864, :1279-1286, :1369`). The rewrite
returns that effective merged view.

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `_get_fr_template_data`, `_get_fr_comp_template_data`, `_get_fr_asso_template_data`, `_get_gf_template_data` (and gp/mc/mq/re/yt) | `frChartTemplateDefaults(code).template` | **Ported, verified** for names, parents, sequence, visibility (inherited from `fr` when unset), and `code_digits` 6. |
| `_get_*_res_company` | `frChartTemplateDefaults(code).company` | **Ported, verified** for all 15 `fr`, 22 effective `fr_comp` and 21 `fr_asso` fields, keyed by Odoo field name. |
| `_get_*_account_account` | `frChartTemplateDefaults(code).accounts` | **Ported, verified**: 1 `fr`, 25 `fr_comp` own, 26 effective, inherited `pcg_31_account`. |
| `_get_fr_account_journal` | `frChartTemplateDefaults(code).journals` | **Ported, verified** for the sale/purchase refund sequences. |
| `_deref_account_tags` overrides (gf/gp/mc/mq/re/yt use `fr_comp`) | `derefAccountTagsTemplate` | **Ported, verified**. |
| `_get_bank_fees_reco_account` | `BANK_FEES_RECO_ACCOUNT`, `isBankFeesRecoAccount` | **Ported** as the search predicate; the `search()` and `super()` fallback are out of scope. |
| Template CSVs (accounts, taxes, groups, fiscal positions, depreciation models) | `FR_ACCOUNTS`, `FR_TAXES`, `FR_TAX_GROUPS`, `FR_FISCAL_POSITIONS`, `FR_DEPRECIATION_MODELS` | **Ported as data** by `generate/chart-bundle.ts`: 940 accounts (235 fr, 436 fr_comp, 269 fr_asso), 48 taxes with 226 repartition lines, 6 tax groups, 10 fiscal positions with 101 tax links, 32 tax alternatives and 6 depreciation models. ORM loading is out of scope. |
| `tax_report_data.xml` | `FR_TAX_REPORT` | **Ported as data** by `generate/tax-report.ts`: 1 report, 2 columns, 132 lines and 351 final expressions (347 XML records plus 13 `aggregation_formula` shortcuts, 9 replacing an XML balance expression and 4 creating one), with sequences, hierarchy levels, foldability, references, scopes and carryover targets. |
| Tax report engine, rendering, PDF/XLSX export | none | **Out of scope**: no engine consumes the rows. |
| Report filter computes (`_compute_report_option_filter`) | `FR_TAX_REPORT` header fields | **Ported as data** for this report from `account.generic_tax_report`'s values; the generic compute is not modelled. |

## FEC export

`l10n_fr_account/wizard/account_fr_fec_export_wizard.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_base_domain` | `:34-41` | `fecBaseDomain` | **Ported, verified** for official/non-official, excluded journals and the tuple conversion. |
| `_onchange_export_file` | `:29-32` | `fecExportTypeAfterTestToggle` | **Ported, verified**. |
| `_get_company_legal_data` | `:79-96` | `fecCompanyLegalData` | **Ported, verified** for no VAT, DOM-TOM, valid French SIREN, invalid SIREN and non-FR country. |
| header and `format_row` | `:100-125` | `FEC_HEADER`, `fecHeaderRow`, `formatFecRow` | **Ported, verified**: 18 columns, `|` delimiter, QUOTE_MINIMAL quoting, CRLF. |
| `to_char(..., '000000000000000D99')` and the Debit/Credit CASEs | `:64-65, :172-173, :248-249, :329-330, :336` | `formatFecAmount`, `fecBalanceAmounts`, `fecLineAmounts`, `fecCurrencyAmount` | **Ported, verified** against PostgreSQL 16 output (sign column, 15 digits, comma decimals, half-up rounding, overflow fill). |
| initial-balance rows | `:161-180, :236-255` | `fecInitialAccountLine`, `fecInitialPartnerLine` | **Ported** for the row values from supplied amounts; the SQL selection/grouping is out of scope. |
| unaffected-earnings merge | `:193-208` | `fecInitialBalanceMerge` | **Ported** for the zero-skip and Debit/Credit pair. **Gap**: Odoo formats the merged amount with `str(float)` rather than `to_char`, which this port does not reproduce. |
| move-line columns and EcritureLib | `:286-338` | `fecMoveLine`, `fecEcritureLib`, `fecDate` | **Ported, verified** against the two concrete Odoo test vectors (sale line and receivable line), including the partner fallback, untrimmed label write and per-column sanitizers. |
| `remove_trailing_newline` | `:360-378` | `removeTrailingNewline` | **Ported, verified** for empty, one and several rows. |
| `generate_fec` filename | `:391-402` | `fecFilename` | **Ported, verified**. |
| `generate_fec` lock date | `:396-399` | `fecLockDatePlan` | **Ported, verified**. |
| SQL execution, cursors, batching, file write, `create_fec_report_action` | `:127-133, :350-358, :407-409` | none | **Out of scope**. |

## Scope, tier and evidence

Covered reference addons: `l10n_fr` and the pure parts of `l10n_fr_account`.
`l10n_fr_pdp`, `l10n_fr_pos_cert`, `l10n_fr_facturx_chorus_pro`, `l10n_fr_payment`
and the views, reports, i18n and ORM/data loading of the two covered addons are
out of scope. The package declares addon tier 1 in `.dependency-cruiser.cjs`
(it imports no other addon) and has no runtime dependency outside the workspace.

Evidence: `packages/addon-l10n-fr/tests/` (countries, company, validation,
identifiers, template-defaults, fec, chart-bundle and tax-report tests) passes
with `bun test`; `bun check` reports no type errors; `bun lint` and `bun fmt
--check` are clean for the package; `bunx depcruise packages/addon-l10n-fr`
reports no dependency violations. The generated data is reproducible with
`generate/chart-bundle.ts` and `generate/tax-report.ts` against the pinned
checkout (`ODOO_OLD=...`).