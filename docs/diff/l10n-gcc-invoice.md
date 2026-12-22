# Gulf Cooperation Council invoice

## Scope

Odoo 20 `l10n_gcc_invoice` makes an invoice bilingual: Arabic as the
secondary language next to English, for a company whose country belongs to
the GCC country group. The Python side is small: `models/account_move.py`
(78 lines), `models/product.py` (24), `models/res_company.py` (13) and
`models/res_config_settings.py` (8), plus a post-init hook in `__init__.py`.
The rest of the addon is presentation: `views/report_invoice.xml`,
`views/res_config_settings_views.xml`, the SCSS asset and translations.

The rewrite lives in `packages/addon-l10n-gcc-invoice`: one root entry
point, `index.ts`, with `lib/country.ts`, `lib/invoice.ts`, `lib/line.ts`
and `lib/product.ts` private. Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_gcc_invoice/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-gcc-invoice` and
unit-tested; it does not mean the ORM wiring, the QWeb rendering or the
translations around it are ported.

## Method mapping

### `account.move` and `account.move.line` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `narration` | `20` | none | **Out of scope**: field storage and `translate=True`. The addon's only Odoo test (`tests/test_gcc_invoice.py`) exercises the ORM translation of company invoice terms into this field, not a pure function. |
| `_get_name_invoice_report` | `22-26` | `gccInvoiceReportName` | **Ported**: returns `l10n_gcc_invoice.l10n_gcc_report_invoice_document` when the company country has the `GCC` group code, otherwise the inherited default (`account.report_invoice_document`, overridable by the caller). Evidence: `tests/invoice.test.ts`; no Odoo test. |
| `_l10n_gcc_get_invoice_title` | `28-31` | `gccInvoiceTitle` | **Ported** as the default hook: returns `null` (Odoo `False`), meaning no custom title. No module in this addon overrides it. |
| `_num2words` | `33-38` | none | **Gap**: delegates to the third-party `num2words` library and applies `.title()`. No equivalent is shipped, so English/Arabic wording and casing are not reproduced. When the library is missing Odoo returns `''`. |
| `l10n_gcc_invoice_tax_amount` and `_compute_tax_amount` | `44, 47-50` | `gccTaxAmount` | **Ported**: `price_total - price_subtotal`. Evidence: `tests/line.test.ts` for taxed, refunded and untaxed lines. |
| `l10n_gcc_line_name` and `_compute_l10n_gcc_line_name` | `45, 52-60` | `gccLineName` | **Ported**: when the line has a product and `name` equals the product display name under `ar_001` or `en_US`, the result is the display name under the invoice partner's `lang`; otherwise `name`. The `with_context(lang=...)` resolution is out of scope: the caller passes the three names. Evidence: `tests/line.test.ts`. |
| `_get_child_lines` | `62-70` | `withGccTaxAmounts` | **Ported** for the GCC augmentation only: each child-line dict gains `l10n_gcc_invoice_tax_amount = price_total - price_subtotal`. The `account` super method that builds the dicts (sections, subsections, collapse) is outside this addon and not ported. Evidence: `tests/line.test.ts`. |
| `_l10n_gcc_get_section_total` | `72-74` | `gccSectionTotal` | **Ported**: the sum of `price_total` over the section lines. `_get_section_lines` membership is the caller's input. Evidence: `tests/line.test.ts`. |
| `_l10n_gcc_get_section_tax_amount` | `76-78` | `gccSectionTaxAmount` | **Ported**: the sum of the computed tax amounts over the section lines. Evidence: `tests/line.test.ts`. |

### `product.product` (`models/product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_display_name` | `11-24` | `arabicNumeralSpacing` | **Ported** for the substitution applied after `super()`: `re.sub(r'(\d)(\s)([\u0600-\u06FF])', ...)` forces two spaces between a numeral and a following Arabic character. The base display-name compute is out of scope; the already computed name is the input. Python's Unicode `\d` is `\p{Nd}` and its `\s` is matched with an explicit class. Evidence: `tests/product.test.ts`, checked against CPython 3 for the same vectors. |

### `res.company` and `res.config.settings`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_gcc_dual_language_invoice` | `res_company.py:7` | none | **Out of scope**: a stored boolean read by the report templates. |
| `l10n_gcc_country_is_gcc` and `_compute_l10n_gcc_country_is_gcc` | `res_company.py:8-13` | `isGccCountry` | **Ported**: true when the company has a country and `'GCC' in country.country_group_codes`. The compute depends on `partner_id.country_id.country_group_ids.code`; the company country is `record.country_id` (related to the company partner's country). Field storage and compute wiring are out of scope. Evidence: `tests/country.test.ts`. |
| `l10n_gcc_dual_language_invoice`, `l10n_gcc_country_is_gcc` related fields | `res_config_settings.py:7-8` | none | **Out of scope**: ORM related-field plumbing (`readonly=False` only on the first). No pure logic. |
| `_l10n_gcc_invoice_post_init` | `__init__.py:6-7` | none | **Out of scope**: a database side effect that installs and activates `ar_001`. |

### Views

`views/report_invoice.xml` and `views/res_config_settings_views.xml` are
**out of scope** as QWeb rendering: the dual-language flags
(`display_in_lang_sec`, `display_in_ar`, `display_in_en`), the bilingual
captions and titles, the tax-totals templates and the settings form have no
pure port here. The model-side decisions they read are covered above.

## Out of scope

- Views, report templates, SCSS assets and translations (`i18n/`).
- ORM fields, computes, related fields and the post-init language activation.
- The `account` super implementations this addon extends
  (`_get_child_lines`, `_get_section_lines`, `_get_name_invoice_report`).
- `num2words`: a third-party library, recorded as a gap, not reimplemented.

## Unknown

- No differential run against Odoo. `l10n_gcc_invoice` ships one test, the
  narration translation test, which is out of scope here; all other expected
  values come from the source.
- `num2words` output for English and Arabic (and `.title()` on it) is not
  reproduced or verified.
- The `\p{Nd}` and explicit whitespace classes are verified against CPython 3
  for representative characters, not proved equivalent over all of Unicode.
- Floating-point section sums follow IEEE 754 in both runtimes, but no Odoo
  vector pins their rounding.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` for the
  invoice-title hook is `null`.
- Strings are returned untranslated (English source), as in the rest of the
  rewrite.
