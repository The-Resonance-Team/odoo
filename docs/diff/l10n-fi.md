# Finland localization behavior

`packages/addon-l10n-fi` ports the pure, DB-free behavior of Odoo 20's
`l10n_fi` addon (odoo-old @67611077d3ee). The public entry point is
`packages/addon-l10n-fi/index.ts`; everything under `lib/` stays private.
The package has four parts: the Finnish payment-reference arithmetic, the
chart/tax bundle as typed data, the VAT report structure, and the chart-template
defaults. Loading the CSV/XML records into the ORM is out of scope, so no
database behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `number2numeric` | `l10n_fi/models/account_move.py:13-27` | `number2numeric` | **Ported, verified** against every vector of `test_references.py` (common, insufficient, excess length, invalid). Odoo raises `UserError`; the port throws `FiError` code `invoice_number_without_digits` with the same en_US message. Python's `\D` is Unicode-aware, the port strips ASCII non-digits: non-ASCII digits are Unknown. |
| `get_finnish_check_digit` | `account_move.py:29-37` | `getFinnishCheckDigit` | **Ported, verified** through the standard-reference vectors. A non-digit base raises `FiError` code `invalid_check_digit_base` where Python's `int(val)` raises `ValueError`; the valid-input result is identical. |
| `get_rf_check_digits` | `account_move.py:39-49` | `getRfCheckDigits` | **Ported, verified** through the creditor-reference vectors. The modulo runs on `BigInt`, so the 20+ digit converted value stays exact where a JS number would lose precision. `isdigit` is the ASCII check, like the Python method for ASCII input. |
| `compute_payment_reference_finnish` | `account_move.py:51-59` | `computePaymentReferenceFinnish` | **Ported, verified** on all seven Odoo vectors (1232, 1326, 1290, 1119, 1106, 1261, 12345678901234567894). |
| `compute_payment_reference_finnish_rf` | `account_move.py:61-72` | `computePaymentReferenceFinnishRf` | **Ported, verified** on all seven Odoo vectors (RF111232, RF921326, RF941290, RF551119, RF181106, RF041261, RF0912345678901234567894). |
| `_get_invoice_reference_fi_invoice`, `_get_invoice_reference_fi_partner`, `_get_invoice_reference_fi_rf_invoice`, `_get_invoice_reference_fi_rf_partner` | `account_move.py:74-88` | `fiInvoiceReference` | **Ported, verified** for both models and both sources. Odoo's `ensure_one` recordset is replaced by plain inputs (`invoiceName`, `partnerId`); `str(partner_id.id)` is `String(partnerId)`. |
| `invoice_reference_model` `selection_add` and its `ondelete` fallbacks | `l10n_fi/models/account_journal.py:8-12` | `FI_INVOICE_REFERENCE_MODELS`, `fiInvoiceReferenceModelOnDelete` | **Ported**: both selection values and labels, and the fallback to `odoo` for `fi`/`fi_rf` (null for any other value). The journal field and its storage are not ported. |
| `_get_fi_template_data` | `l10n_fi/models/template_fi.py:9-13` | `fiChartTemplateDefaults().codeDigits` | **Ported**: `'4'`. |
| `_get_fi_res_company` | `template_fi.py:15-36` | `fiChartTemplateDefaults().company` | **Ported** as data: all 16 fields, keyed by Odoo field name. No loader applies them. |
| `_get_fi_account_account` | `template_fi.py:38-45` | `fiChartTemplateDefaults().accounts` | **Ported** as data for `account_1501` (stock expense `account_4000`, stock variation `account_4400`). |
| `account.account` CSV rows | `l10n_fi/data/template/account.account-fi.csv` | `FI_ACCOUNTS` | **Ported as data**, 971 rows. ORM loading is out of scope. |
| `account.account.tag` XML records | `l10n_fi/data/account_account_tag_data.xml` | `FI_ACCOUNT_TAGS` | **Ported as data**, 134 tags after merging duplicate xmlids in document order (Odoo's loader updates the earlier record). |
| `account.tax.group` CSV rows | `account.tax.group-fi.csv` | `FI_TAX_GROUPS` | **Ported as data**, 6 groups. |
| `account.tax` CSV rows | `account.tax-fi.csv` | `FI_TAXES` | **Ported as data**, 52 taxes and 238 repartition lines, parsed with `_parse_csv`'s continuation-row algorithm. ORM loading and Odoo's runtime default repartition lines are not ported. |
| `account.fiscal.position` CSV rows | `account.fiscal.position-fi.csv` | `FI_FISCAL_POSITIONS` | **Ported as data**, 6 positions. |
| VAT report structure | `l10n_fi/data/account_tax_report_line.xml` | `FI_TAX_REPORT` | **Ported as structure**: 1 report, 1 column, 23 lines, 25 expressions (21 explicit + 4 shortcut-created), Odoo's auto sequences, hierarchy levels, foldability and formula references. The report engine is not built. |
| Business ID / VAT validation, country helpers, export decisions, domain/context builders | none in `l10n_fi` | none | **Not applicable**: this addon defines none. The demo data only sets a company VAT string (`FI 20774740`), with no validator. |

### Verified versus unknown

Verified by `packages/addon-l10n-fi/tests/` (5 files, 52 tests, 1468
expects): every reference vector above, the selection values and fallback, the
bundle counts and key rows, every bundle cross-reference, every template
default and its three fail-closed cases, the report header, sequences, hierarchy,
foldability, formulas and tag references.

Unknown or not implemented:

- ORM loading of the CSV/XML records, database identity/XML ids, chart
  installation and company setup. `fiChartTemplateDefaults` is data only: no
  loader consumes it.
- Odoo's runtime default repartition lines for a tax with none in the CSV
  (`tax_dom_purchase_0`), and the computed `use_in_tax_closing` and tax group
  fallbacks a real load applies.
- The report engine (formula evaluation, rendering), PDF/XLSX export and the
  report UI.
- `account_journal.invoice_reference_model` storage and the ondelete write
  itself; only the values and the fallback decision are ported.
- Non-ASCII digit handling in the reference arithmetic.
- Views, demo data, migrations (`migrations/13.0.2/end-migrate_update_taxes.py`)
  and the `fi.po` translations.

## Payment references

`lib/reference.ts` keeps Odoo's pipeline exactly:

1. `number2numeric`: strip non-digits, pad a short number with leading `11`,
   truncate to 19 digits.
2. `getFinnishCheckDigit`: weight digits from the end by 7, 3, 1; the check
   digit is `(10 - total % 10) % 10`.
3. `getRfCheckDigits`: convert the base plus `RF00` to digits (letters become
   `charCode - 55`) and return `98 - value % 97`, padded to two digits.

`INV123` shows the composition: `123` -> check digit `2` -> `1232`; the RF
form adds the RF check digits of `1232` (`11`) in front: `RF111232`.

## Chart and tax bundle

`lib/bundle.json` is generated by `generate/bundle.ts` from the pinned CSVs and
the account-tag XML; `lib/bundle.ts` is its typed surface. Counts are asserted
by the generator and pinned again by `tests/bundle.test.ts`:

| Data | Count |
| --- | --- |
| accounts | 971 |
| account tags | 134 |
| tax groups | 6 |
| fiscal positions | 6 |
| taxes | 52 (all percent) |
| repartition lines | 238 |
| distinct repartition tag names | 19 |
| fiscal-position links on taxes | 78 |
| `original_tax_ids` links | 51 |
| accounts carrying tags | 899 |

The bundle carries all account rows for auditability; it creates nothing. The
account rows referenced by tax repartition lines are only `account_1763` and
`account_2930` (`fiTaxAccountClosure`). Tax names have no Finnish translation
column in the CSV, so `name` stays English while descriptions and invoice labels
carry `fi_FI`.

## VAT report structure

`lib/report-bundle.json` is generated by `generate/report.ts`; `lib/report.ts`
exposes `FI_TAX_REPORT`. The XML sets no sequences, so the port reproduces
Odoo's shared `auto_sequence` counter per `<odoo>` element: report 10, column
20, lines 30-250 in document order. Hierarchy levels come from the parent chain
(1 for roots, +2 per level) and foldability from the stored compute: children
=> `always_unfolded`, an aggregation/external expression => `never_unfolded`,
otherwise `always_unfolded`, with the XML's explicit `foldable` winning on the
two 25.5/24 and 14/13.5 subtotal lines.

The report references 20 distinct tax tag names. 19 are defined by the tax
bundle's repartition lines; `fi_vat_relief` is referenced by
`vat_report_relief` but no Finnish tax carries it (`fiReportMissingTags`). This
is a source-data gap, not a port choice: Odoo resolves tags by name and would
find no tag for that expression unless one is created elsewhere.

## Chart-template defaults

`fiChartTemplateDefaults()` returns `codeDigits`, `company` (16 fields) and
`accounts` (`account_1501` with two stock fields). Field names are Odoo's
snake_case names because no loader or Prisma target exists in this package; a
future loader maps them to its schema. The function validates every xmlid
target against the bundle and throws `FiError` code
`unknown_template_default_target` for a missing account, tax or country.

Evidence: `odoo-old/addons/l10n_fi/` at 67611077d3ee (models, data, tests),
`packages/addon-l10n-fi/generate/`, `packages/addon-l10n-fi/lib/` and
`packages/addon-l10n-fi/tests/`.
