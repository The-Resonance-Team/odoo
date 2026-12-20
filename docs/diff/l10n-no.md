# Norway localization behavior

`packages/addon-l10n-no` ports the pure part of Odoo 20's `l10n_no` addon
plus the Norway-specific rules of the base and `account_edi_ubl_cii` code it
relies on. The public entry point is `packages/addon-l10n-no/index.ts`;
`lib/` holds the implementation and is private. There is no ORM model, no
database loader and no view or report rendering, so no database or endpoint
behavior is claimed. The chart, tax and report definitions are carried as
generated data (`lib/bundle.json`, `lib/report-bundle.json`) with typed
surfaces in `lib/bundle.ts` and `lib/report.ts`.

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's logic; "Unknown" means no evidence.

## Chart template defaults and data

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `_get_no_template_data` (`l10n_no/models/template_no.py:9-13`) | `norwayChartTemplateDefaults().codeDigits` | **Ported**: `code_digits` is `'4'`. |
| `_get_no_res_company` (`template_no.py:15-35`) | `norwayChartTemplateDefaults().company` | **Ported** as field-to-value data: 1 country ref, 3 literal prefixes and 12 xmlid refs. The mapping fails closed with `NorwayTemplateError` when the bundle lacks a referenced target. Applying it to `res.company` is the loader's job and is not ported. |
| `account.tax.group` template rows (`data/template/account.tax.group-no.csv`) | `NORWAY_TAX_GROUPS` | **Ported** as data: 5 groups (0/10/12/15/25%), all `country_id = base.no`, English and `nb_NO` names. |
| `account.tax` template rows (`data/template/account.tax-no.csv`) | `NORWAY_TAXES`, `NORWAY_TAG_NAMES` | **Ported** as data: 32 taxes, 148 repartition lines, 39 distinct tax tag names, amounts/amount types/uses/groups, `l10n_no_standard_code` and `active`. Two taxes are inactive (`tax13`, `tax14`), matching the CSV. |
| `account.tax.l10n_no_standard_code` (`l10n_no/models/account_tax.py:4-7`) | `NorwayTaxBundleRow.standardCode` | **Ported** as the CSV column. The field definition itself is schema, not behavior. |
| `account.account` template rows (`data/template/account.account-no.csv`) | `NORWAY_ACCOUNTS` | **Ported** as data: 746 accounts with code, translated name, account type, tag names, reconcile and non-trade flags. |
| Chart loading, `try_loading`, CSV/XML ORM loading | - | **Out of scope**: no database writer is ported. |
| `_preserve_tag_on_taxes` post-init hook (`l10n_no/__init__.py:6-8`) | - | **Out of scope**: needs the ORM chart template and existing tags. |
| Migration `2.1/end-migrate_update_taxes.py` | - | **Out of scope**: reloads the chart through the ORM. |
| Tax form view (`views/account_tax.xml`) | - | **Out of scope**: UI only. |

The CSVs are parsed with the same rules as
`account.chart.template._parse_csv` (`addons/account/models/chart_template.py:1347-1400`):
rows with an id set top-level values, `/` columns append one sub-record per
path per row, `@` columns are translations and empty values are skipped.
`generate/bundle.ts` regenerates the bundle and asserts every count.

## Tax report structure

`data/account_tax_report_data.xml` (556 lines) defines one `account.report`
(`tax_report`), one `account.report.column`, 48 `account.report.line` and 40
`account.report.expression` records; `lib/report-bundle.json` carries them and
`NORWAY_TAX_REPORT` is the typed surface.

| Area | Status |
| --- | --- |
| XML structure, names and formulas | **Ported**: counts pinned by `tests/report.test.ts` |
| Sequence numbers | **Ported** as Odoo's XML-loader `auto_sequence` values (`odoo/tools/convert.py:472-475`, `:661-665`): report 10, column 20, lines 30-500 |
| Foldability | **Ported** from `_compute_foldability` (`account_report.py:489-502`): only the SUM line is `never_unfolded` |
| Formula references | **Ported** as data: 39 tax tag names (all present in the tax bundle) and the line codes read by the one aggregation |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the rows |
| PDF/XLSX export and UI | **Not built** |
| Report fields the XML does not set (`active`, `search_bar`, filters, `load_more_limit`, ...) | **Unknown**: left at the ORM default, no parity claimed |

l10n_no defines no domain or context builder, so this port has no domain
helper: the only field-level behavior is the journal selection above and the
company related field.
The XML repeats `root_report_id ref="account.generic_tax_report"` twice; the
bundle records the single value because both fields are identical. The
expressions keep Odoo's defaults `date_scope = strict_range`
(`account_report.py:694-705`) and no subformula or carryover target, because
the XML sets none.

## KID payment references

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_kid_number` | `l10n_no/models/account_move.py:25-29` | `kidReference` | **Ported, verified**: partner id zero-padded to 7 and cut to the last 7, move-name digits zero-padded to 7 and cut to the last 7, then the Luhn check digit. |
| `_get_invoice_reference_no_invoice` | `account_move.py:11-16` | `kidReference` | **Ported**: it returns `_get_kid_number()` unchanged. |
| `_get_invoice_reference_no_partner` | `account_move.py:18-23` | `kidReference` | **Ported**: it returns `_get_kid_number()` unchanged, so the journal's `invoice_reference_type` does not change the value. |
| `luhn.calc_check_digit` | python-stdnum `stdnum/luhn.py` | `luhnCheckDigit` | **Ported, verified** against the classic `7992739871 -> 3` vector and the Odoo label example `000001024000083`. |
| `luhn.is_valid` | python-stdnum `stdnum/luhn.py` | `luhnIsValid` | **Ported** as the mod-10 check. |
| `invoice_reference_model` selection (`account_journal.py:10-12`) | `journal.ts` | **Ported** as the `'no'` value, its label and the `ondelete` rewrite to `'odoo'`; the field definition itself stays schema. |

Unknown or not implemented:

- Python `str.isdigit` accepts any Unicode decimal digit; the port keeps
  ASCII `0-9`, so non-ASCII digits are dropped (documented in `lib/kid.ts`).
- Multi-record iteration and `ensure_one`: the pure function takes one
  partner id and one move name.
- The journal field's `selection_add` mechanics and the ondelete lambda's
  recordset write.

## Organisation number and VAT

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `check_vat_no` | `odoo/addons/base/models/res_partner.py:2143-2168` | `checkVatNo` | **Ported, verified** for 9 digits, the 12-character MVA form, a bad check digit, a bad length, spaces and non-digits. Odoo does not strip a `NO` prefix here, so `NO974760673MVA` fails; pinned by a test. |
| `NO_EN` identifier metadata | `odoo/tools/partner_identifiers.py:846-855` | `normalizeOrgNr`, `isValidOrgNr` | **Ported**: stdnum.no.orgnr semantics (whitespace compacted, 9 digits, mod-11 check digit). The metadata record itself (scheme `0192`, label, placeholder) stays base storage. |
| `get_deduced_identifiers` NO_VAT branch | `partner_identifiers.py:1043-1044` | `deduceNoEnFromVat` | **Ported**: optional `NO` prefix stripped, first 9 characters kept, no validation. |
| `normalize_vat_for_ubl` Norway rules | `account_edi_ubl_cii/tools/partner_identifiers.py:89-92` | `normalizeNorwayVatForUbl` | **Ported, verified**: prefix `NO` when missing (case-insensitive test), append `MVA` when missing (case-sensitive test). The HU/DK rules of the same function belong to those countries. |
| `stdnum.no.mva.validate` | python-stdnum `stdnum/no/mva.py` | `isValidMva` | **Ported**: optional `NO` prefix and `MVA` suffix around a valid organisation number. |
| `NO-R-001` constraint | `account_edi_ubl_cii/models/account_edi_xml_ubl_bis3.py:378-387` | `norwaySupplierVatConstraint` | **Ported, verified** for valid and invalid supplier numbers and for non-NO suppliers. Returns the English source message; the `_` translation is not ported. |
| `NO-R-002` supplier tax scheme node | `account_edi_ubl_cii/models/account_edi_ubl_pint.py:241-249` | `norwaySupplierTaxSchemeNode` | **Ported**: the `Foretaksregisteret`/`TAX` node for a Norwegian supplier, null otherwise. The SE branch is another country. |

Partner helpers:

- `res.partner.l10n_no_bronnoysund_number` (`l10n_no/models/res_partner.py:7-11`)
  maps to `bronnoysundNumber` (compute) and `setBronnoysundNumber`
  (inverse): **Ported**. The inverse validates and normalizes through
  stdnum.no.orgnr and removes `NO_EN` for an empty value; the ORM raises
  `ValidationError`, the port throws `NorwayIdentifierError`.
- `_deduce_country_code` (`res_partner.py:22-26`) maps to
  `deduceCountryCode`: **Ported**; a stored `NO_EN` forces `'NO'`, otherwise
  the base result is kept.
- `res.company.l10n_no_bronnoysund_number` (`l10n_no/models/res_company.py:5-9`)
  is a related field over the partner value: **Out of scope** (ORM relation),
  the partner helpers above are its behavior.
- The `res.partner` VAT validation pipeline (`_run_vat_checks`,
  `_format_vat_number`, cross-border fallback) is **not ported**: only the
  Norway-specific `check_vat_no` predicate is.

## Export decisions, SAF-T

The pinned Odoo 20 tree contains no Norwegian SAF-T implementation: a
case-insensitive search for `saft` under `addons/` matches only
`l10n_lt`, `l10n_at` and `l10n_ro_edi_stock`, and `l10n_no` has no EDI
module of its own. The only Norway-specific export behavior found is the
EHF/Peppol BIS3 VAT normalization, NO-R-001 constraint and NO-R-002 tax
scheme node above. The XML writers, the UBL document assembly and the import
pipeline are **Out of scope**.

## Evidence

Sources: `odoo-old/addons/l10n_no` (models, data, views, migrations),
`odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/odoo/tools/partner_identifiers.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account_edi_ubl_cii` and python-stdnum, at commit
`67611077d3ee`. Tests: `packages/addon-l10n-no/tests/`.
