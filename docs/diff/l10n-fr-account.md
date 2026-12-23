# France localization (l10n_fr_account)

`packages/addon-l10n-fr-account` ports the pure, DB-free behavior of Odoo
20's `l10n_fr_account` and the `l10n_fr` helpers it calls. The public entry
point is `packages/addon-l10n-fr-account/index.ts`; implementation stays
private under `lib/`. No ORM recordset, view, report engine or database write
is claimed: the functions take plain values and return plain values.

Reference: `odoo-old/addons/l10n_fr_account` (Odoo 20) and
`odoo-old/addons/l10n_fr/models`, read-only. Status is per method, not general
parity. "Verified" means the listed cases are covered by
`packages/addon-l10n-fr-account/tests`.

## Method mapping

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.company._get_france_country_codes` | `l10n_fr/models/res_company.py:22-26` | `FRANCE_COUNTRY_CODES`, `isFranceCountryCode` | **Ported, verified** for all 13 codes, a non-French code, null and undefined. |
| `res.company.is_france_country`, `res.partner.l10n_fr_is_french` | `l10n_fr/models/res_company.py:17-20`, `res_partner.py:14-17` | `isFrenchCountry` | **Ported, verified** (same comparison as above). |
| `res.company._is_accounting_unalterable` | `l10n_fr/models/res_company.py:28-31` | `isAccountingUnalterable` | **Ported, verified** for no VAT and no country, French with VAT, DOM-TOM, and Monaco. |
| DOM-TOM check by `country_group_codes` | `l10n_fr_account/wizard/account_fr_fec_export_wizard.py:90` | `isDomTomCountry`, `DOM_TOM_COUNTRY_GROUP_CODE` | **Ported, verified** for the group present, mixed groups, absent and null. The group's country list is base data. |
| `res.partner._l10n_fr_get_siren_from_vat` | `l10n_fr/models/res_partner.py:6,19-23` | `sirenFromVat` | **Ported, verified** on l10n_fr's own vectors (`FR23334175221`, `fr 23 334 175 221`, `BE23334175221`) plus short, long and non-numeric keys. Python `fullmatch` is an anchored regex. |
| `stdnum.fr.siren.is_valid` | `account_fr_fec_export_wizard.py:10,93` | `isValidSiren`, `luhnValid` | **Ported, verified** for the two test SIRENs, an invalid check digit, wrong lengths, non-digits and empty. |
| `stdnum.fr.siret.to_siren` | `odoo/tools/partner_identifiers.py:1031-1032` | `siretToSiren` | **Ported, verified** for both test SIRETs and a spaced SIRET. |
| `stdnum.fr.siret.is_valid` (FR_SIRET validation metadata) | `odoo/tools/partner_identifiers.py:671-681` | `isValidSiret` | **Ported, verified** for both test SIRETs, an invalid check digit, wrong length and the La Poste rule (a SIRET with prefix 356000000 whose digit sum is a multiple of 5 is valid even when Luhn fails). |
| `res.partner._compute_l10n_fr_siret` / `_inverse_l10n_fr_siret` | `l10n_fr_account/models/res_partner.py:10-17` | `computeL10nFrSiret`, `setAdditionalIdentifier` | **Ported, verified** for the compute, the set/deduce/remove inverse and the invalid-number error. The ORM ValidationError is a typed `FrIdentifierError`; no record is written. |
| `res.partner._compute_l10n_fr_siren` / `_inverse_l10n_fr_siren` | `l10n_fr_account/models/res_partner.py:19-27` | `computeL10nFrSiren`, `getAllIdentifiers`, `setAdditionalIdentifier` | **Ported, verified** for SIREN deduced from SIRET, an explicit SIREN winning, VAT-only input and the inverse. |
| `res.partner._get_identifier_fields` | `l10n_fr_account/models/res_partner.py:39-44` | `identifierFields` | **Ported, verified**: `['vat', 'FR_SIRET', 'FR_SIREN']`, extending a supplied base list. |
| `res.partner._compute_same_vat_partner_id` (FR extension) | `l10n_fr_account/models/res_partner.py:29-37` | `sameVatPartnerAfterSiretCheck` | **Ported, verified** on the four cases of `l10n_fr_account/tests/test_res_partner.py` plus a non-French partner and no same-VAT partner. The base compute (VAT normalization, domain, child_of exclusion) is not modelled; the caller supplies its result. |
| `res.partner._get_preferred_routing_identifier_vals` | `l10n_fr_account/models/res_partner.py:46-55` | `preferredRoutingIdentifier` | **Ported, verified** for the FR_VAT to FR_CTC conversion (scheme 0225, SIREN value), a non-FR_VAT key, a non-French country and an invalid VAT. The base selection of the preferred identifier (`account_edi_ubl_cii/models/res_partner.py:234-255`) is not modelled. |
| `account.move._compute_l10n_fr_is_company_french` | `l10n_fr_account/models/account_move.py:19-22` | `isCompanyFrench` | **Ported, verified** for France, DOM-TOM, Monaco, another country and null. |
| `account.move._compute_show_delivery_date` | `l10n_fr_account/models/account_move.py:24-29` | `showDeliveryDate` | **Ported, verified** for a French sale, a French non-sale, and non-French moves keeping the base value. |
| `account.move._get_view` shipping `groups` removal | `l10n_fr_account/models/account_move.py:9-17` | `removesShippingFieldGroups` | **Ported, verified** for form vs another view, French vs non-French company and the shipping field present or not. The arch xpath itself is not ported. |
| `base.document.layout._default_report_footer` | `l10n_fr_account/models/base_document_layout.py:8-14` | `defaultReportFooter` | **Ported, verified** for a French company with a SIRET (`<br/>SIRET: ...`), no SIRET, a non-French company and an empty base footer. The translated msgid is English `SIRET: %s`. |
| `@template('fr')`, `('fr_asso')`, `('fr_comp')` data | `models/template_fr.py:9-15`, `template_fr_asso.py:8-14`, `template_fr_comp.py:8-15` | `FR_TEMPLATE`, `FR_ASSO_TEMPLATE`, `FR_COMP_TEMPLATE` | **Ported**: name msgid, parent, visible, sequence and `code_digits` with the source's int/string types. |
| `_get_fr_res_company`, `_get_fr_asso_res_company`, `_get_fr_comp_res_company` | `template_fr.py:17-37`, `template_fr_asso.py:16-42`, `template_fr_comp.py:17-44` | `FR_COMPANY_DEFAULTS`, `FR_ASSO_COMPANY_DEFAULTS`, `FR_COMP_COMPANY_DEFAULTS`, `FR_COMPANY_DEFAULTS_BY_TEMPLATE` | **Ported** every field (15 / 21 / 22) with the Odoo field names and xmlid refs. `Odoo keys by self.env.company.id`; the key is dropped because the mapping targets the company being loaded. |
| `_get_fr_account_journal` | `template_fr.py:39-44` | `FR_JOURNAL_DEFAULTS` | **Ported**: sale and purchase `refund_sequence: True`. |
| `_get_fr_account_account` | `template_fr.py:56-62` | `FR_ACCOUNT_DEFAULTS` | **Ported**: `pcg_31_account` stock expense `pcg_601_account`, stock variation `pcg_6031`. |
| `_get_fr_comp_account_account` | `template_fr_comp.py:46-149` | `FR_COMP_ACCOUNT_DEFAULTS` | **Ported**: all 25 asset accounts with their depreciation and expense accounts. |
| `_get_bank_fees_reco_account` | `template_fr.py:46-54` | `BANK_FEES_RECO_ACCOUNT_DOMAIN`, `BANK_FEES_RECO_ACCOUNT_LIMIT` | **Ported** as the exact search domain and limit; the search, the `with_company` context and the `super()` fallback are the caller's. |
| Child templates `mc/gf/gp/mq/re/yt` parent and `code_digits` | `template_mc.py:9-14` and the same in `template_gf.py`, `template_gp.py`, `template_mq.py`, `template_re.py`, `template_yt.py` | `FR_CHILD_TEMPLATE_CODES`, `FR_CHILD_TEMPLATES` | **Ported**: each has `parent: 'fr_comp'` and `code_digits: '6'` (string, unlike the fr templates' int). |
| Child template `_deref_account_tags` | `template_mc.py:16-19` and the same override in the five other children | `derefAccountTagsTemplateCode` | **Ported**: the six children resolve tags through `fr_comp`; any other code is unchanged. |
| Tax report XML structure | `data/tax_report_data.xml` (2931 lines) | `FR_TAX_REPORT` in `lib/tax-report.ts`, generated by `generate/tax-report.ts` | **Ported structure**: 1 report, 2 columns, 132 lines, 347 XML expressions plus 4 expressions Odoo materializes from `aggregation_formula` shortcuts, 99 distinct tax tags. See below. |
| `account.tax.group` rows | `data/template/account.tax.group-fr.csv:2-7` | `FR_TAX_GROUPS` | **Ported**: 6 groups with en/fr labels and `base.fr`. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-fr.csv:2-11` | `FR_FISCAL_POSITIONS` | **Ported**: 10 rows with sequence, en/fr name, auto-apply, VAT requirement, country/group refs and active flag, in file order. |
| `account.account.tag` rows | `data/account_chart_template_data.xml:3-13` | `FR_ACCOUNT_TAGS` | **Ported**: Salaries and Social charges, applicability accounts, en/fr labels. |
| EU-VAT-without-Monaco country group | `data/account_data.xml:5-25` | `EU_VAT_WITHOUT_MONACO` | **Ported** as data: name, code `EU-VAT-no-mc`, 27 country xmlids and 7 excluded state xmlids. |
| `l10n_fr.fr_and_mc_and_drom` group members | `l10n_fr/data/res_country_data.xml:9-22` | `FR_AND_MC_AND_DROM_COUNTRY_XMLIDS` | **Ported** as data (7 xmlids). |
| FEC `_get_base_domain` | `account_fr_fec_export_wizard.py:34-41` | `fecBaseDomain` | **Ported, verified** for official/nonofficial, excluded journals present or empty. `_accessible_branches()` is the caller's input. |
| FEC `_get_company_legal_data` | `:79-96` | `fecCompanyLegalData` | **Ported, verified** for no VAT, DOM-TOM, a French VAT with a valid SIREN, an invalid SIREN, a short VAT, and a non-French VAT. |
| FEC `generate_fec` file name, suffix and lock-date decision | `:382-405` | `fecFileName`, `fecExportTypeSuffix`, `fecLockDateUpdate` | **Ported, verified** for both export types, the date formatting, the three lock-date branches and test mode. The company write and the stream are not ported. |
| FEC `_onchange_export_file` and date defaults | `:18-19,29-32` | `fecExportTypeOnchange`, `fecReportDates` | **Ported, verified**. |
| FEC `format_row` (csv writer) | `:121-125` | `formatFecRow` | **Ported, verified** for delimiter/quote/newline quoting, quote doubling, nulls and CRLF. |
| FEC `to_char(..., '000000000000000D99')` and Debit/Credit cases | `:64-65,172-173,248-249,329-330` | `formatFecAmount`, `fecDebitCredit`, `fecLineDebitCredit` | **Ported, verified** against the Odoo FEC test amounts (` 000000000003000,00`, `-000000000001000,00`, `0,00`), half-away-from-zero rounding and the zero cases. |
| FEC text escaping | `:166,242,244,286-291,302,307-308,328` | `sanitizeFecText` with modes space/remove/none | **Ported, verified** per mode. |
| FEC partner auxiliary fields and `PieceRef` | `:243-244,292-304,305-308` | `fecInitialPartnerAuxNumber`, `fecLinePartnerAuxNumber`, `fecLinePartnerAuxLabel`, `fecPieceRef` | **Ported, verified** for receivable/payable and other accounts, empty refs and the '-' fallback. |
| FEC `EcritureLib` case and `BTRIM` | `:310-328` | `fecMoveLineLabel`, `btrimFecChars` | **Ported, verified** for a line name, the partner-move fallback, whitespace-only names and sanitization. |
| FEC `remove_trailing_newline` | `:360-380` | `removeTrailingNewline` | **Ported, verified** for several rows, one row, no rows and a row without CRLF (the wizard still slices two characters). |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-fr-account/tests`: the
vectors above, the exact chart-template mappings and counts, the tax report
counts, sequences, hierarchy rule, foldability rule, formulas and reference
extraction.

Unknown or not implemented:

- Every ORM field definition, compute/store wiring, recordset iteration,
  access rule and translation mechanism.
- `_l10n_fr_post_init_hook` (`__init__.py:11-23`): preserving tags on taxes,
  the publisher-warranty ping and creating the secure closing sequences.
- The FEC SQL streams: `_do_query_unaffected_earnings`, the initial-balance
  queries, cursors and batch paging (`:43-77,138-269,271-358`). The pure
  formatting they feed is ported; the database reads and the final file
  generation are not.
- `to_char` for amounts above 15 integer digits (PostgreSQL overflow
  rendering) and for floats whose shortest representation is exponential.
- The 227-line `account.tax-fr.csv`, the three `account.account-fr*.csv`
  tables and `account.depreciation.model-fr_comp.csv`: these are chart data
  loaded by the ORM. This package ports the template mappings that reference
  their xmlids, not the rows themselves.
- The account menu, the invoice view, the FEC wizard view and the migration
  script (`migrations/2.2/pre-migrate-add-bank-xmlid.py`).
- The tax report engine that evaluates the formulas, and the report rendering
  and exports.

## Tax report structure

`lib/tax-report-bundle.json` is generated from `tax_report_data.xml` by
`generate/tax-report.ts` (run with `ODOO_OLD=<path> bun run
packages/addon-l10n-fr-account/generate/tax-report.ts`). It records the report
header, the 2 columns, and for every line: parent, code, en/fr name, final
hierarchy level (explicit or the `account_report.py:468-475` compute), the
`auto_sequence` sequence, foldability (`account_report.py:490-502`), the
`aggregation_formula` shortcut, and its expressions with verbatim formula,
subformula, date scope, carryover target and the references each formula reads
(tax tags, line codes). Nested records are created after their parent by
`convert.py:400-500`, and sequences are 10, 20, ... per top-level record
(`convert.py:473,628-666`): report 10, columns 20-30, lines 40-1350.

The four non-empty `aggregation_formula` shortcuts (Y4, Y5, X5, Z5) become
expressions with `xmlid: null` and `origin: 'aggregation_formula'`, like the
expressions Odoo creates without an external id (`account_report.py:581-610`).
The nine empty `aggregation_formula` fields are upgrade cleanup that deletes a
former expression; a fresh structure has nothing to delete.

## Evidence

- `bun check` (package): no type errors in 26 files.
- `bun test` (package): 73 tests pass, 0 fail, 1227 expects, 10 files.
- `bunx depcruise packages/addon-l10n-fr-account`: no dependency violations
  (30 modules, 48 dependencies).
- Declared addon tier: none. The package imports no other addon package, so
  `.dependency-cruiser.cjs` needs no tier entry.
- Branch `xirothedev/wave72-l10n-fr-account`; no pull request.
