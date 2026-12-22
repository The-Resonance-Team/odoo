# Slovenia localization behavior

`packages/addon-l10n-si` ports the pure part of Odoo 20's `l10n_si` addon
(commit 67611077d3ee). The public entry point is
`packages/addon-l10n-si/index.ts`; everything under `lib/` stays private.
The package takes plain values, not recordsets, and returns what Odoo would
assign instead of writing it. ORM loading, views, reports, demo data and
translations are not ported, so no database or endpoint behavior is claimed.

## Payment references

`l10n_si/models/account_move.py` adds the `si` model to
`account.journal.invoice_reference_model`; Odoo dispatches
`_get_invoice_reference_{model}_{type}` from
`account/models/account_move.py:4550-4558`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `invoice_reference_model` selection entry | `l10n_si/models/account_journal.py:8-10` | `SI_INVOICE_REFERENCE_MODEL`, `SI_INVOICE_REFERENCE_LABEL` | **Ported**. The `ondelete` write-back is `SI_INVOICE_REFERENCE_FALLBACK`. |
| `_default_invoice_reference_model` | `account/models/account_journal.py:60-68` | `defaultInvoiceReferenceModel` | **Ported, verified**: a model prefixed by the lowercased company country code, else `odoo`. Selection order is the caller's `availableModels`. |
| `_get_invoice_reference_si_partner` | `l10n_si/models/account_move.py:32-45` | `siPartnerReference` | **Ported, verified**: P3 is the partner id. |
| `_get_invoice_reference_si_invoice` | `l10n_si/models/account_move.py:47-62` | `siInvoiceReference` | **Ported, verified**: P3 is the trailing digit run of the name with leading zeros stripped, or `0`. Zeros are stripped as text, so long runs keep full precision. |
| `_build_invoice_reference` | `l10n_si/models/account_move.py:64-76` | `buildSiReference` | **Ported, verified**: `SI01 P1-P2-P3K` where P1 is the journal id, P2 the last two digits of the invoice year and P3 the caller value. The code, not the docstring (which swaps P1/P2), is the reference. |
| MOD 11 check digit | `l10n_si/models/account_move.py:70-75` | `siReferenceCheckDigit` | **Ported, verified**: weights 2..13 right-to-left, raw 10/11 becomes 0, more than 12 digits truncate like Python's `zip`. |

Generated references are validated in `tests/reference.test.ts` with
`isValidStructuredReferenceSi` from `@odoo/addon-account-qr-code-sepa` (the
already-ported `account/tools/structured_reference.py:126-168`), against the
valid and invalid vectors of Odoo's
`account/tests/test_structured_reference.py:111-131`.

## Taxable supply date decisions

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_show_taxable_supply_date` | `l10n_si/models/account_move.py:11-15` | `showTaxableSupplyDate` | **Ported, verified**: true for SI non-entry moves that are draft or carry a taxable supply date. |
| `_compute_taxable_supply_date_placeholder` | `l10n_si/models/account_move.py:17-21` | `taxableSupplyDatePlaceholder` | **Ported, verified**: `Invoice Date` for SI, empty otherwise. The English source string is returned; translation is not ported. |
| `_get_accounting_date_source` | `l10n_si/models/account_move.py:23-24` over `account/models/account_move.py:901-903` | `accountingDateSource` | **Ported, verified**: the taxable supply date for SI moves, else `invoice_date or date`. |
| `_get_invoice_currency_rate_date` | `l10n_si/models/account_move.py:26-27` over `account/models/account_move.py:1164-1166` | `invoiceCurrencyRateDate` | **Ported, verified**: the taxable supply date for SI moves, else `invoice_date or today`. |
| `_get_default_currency_rate_date` | `l10n_si/models/account_move.py:29-30` over `account/models/account_move.py:1168-1170` | `defaultCurrencyRateDate` | **Ported, verified**: the taxable supply date for SI moves, else `invoice_date or create_date.date()`. |
| `test_taxable_supply_date_with_lock_dates` | `l10n_si/tests/test_taxable_supply_date_with_lock_dates.py` | none | **Out of scope**: it posts invoices through the ORM and exercises lock dates, which [Account master data](account-master.md) owns. The pure date choice it depends on is ported above. |

The lock-date arithmetic itself (`_get_accounting_date`) stays in
`packages/addon-account`.

## Chart template and data

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `template_si.py:9-13` `_get_si_template_data` (`code_digits` 6) | `siChartTemplateDefaults().codeDigits` | **Ported**. |
| `template_si.py:15-33` `_get_si_res_company` (13 values) | `siChartTemplateDefaults().company` | **Ported**, keyed by `CompanyAccount` Prisma field names. Targets are checked against the bundle and a missing one throws `unknown_template_default_target`. |
| `data/template/account.account-si.csv` (607 accounts) | `SI_ACCOUNTS` | **Ported** as data: xmlid, six-digit code, account type, translated name, reconcile and non-trade flags, parent. |
| `data/template/account.tax.group-si.csv` (8 groups) | `SI_TAX_GROUPS` | **Ported** as data: xmlid, translated name, country code. |
| `data/template/account.fiscal.position-si.csv` (5 positions) | `SI_FISCAL_POSITIONS` | **Ported** as data: sequence, auto-apply, VAT-required, country/country group and the 15 source/destination account pairs. |
| `data/template/account.tax-si.csv` (57 taxes) | `SI_TAXES` | **Ported** as data: amount/type/use, group, fiscal positions, original taxes, legal notes and the 256 repartition lines with tag names and accounts. |
| `data/res_country_data.xml:26` `address_format` on `base.si` | `SI_ADDRESS_FORMAT`, `formatSiAddress` | **Ported, verified**: the format plus `_display_address`'s space collapse, per-line strip and empty-line drop. |
| `data/res_country_data.xml:3-23` address view | none | **Out of scope**: UI. |
| CSV ORM loading and the chart loader | none | **Out of scope**: the loader that creates rows is the database layer; the bundle only carries the data. |

The bundle is generated by `generate/bundle.ts` from the pinned sources; the
generator asserts every count and every cross-reference (tax groups, fiscal
positions, original taxes, repartition accounts, fiscal position account
pairs). `SI_TAX_TAG_NAMES` is the sorted unique set of repartition tag names.

## Tax report structures

`l10n_si/data/account_tax_report_{,ir_,pd_,pr_}data.xml` define four reports:

| Report | Xmlid | Lines | Status |
| --- | --- | --- | --- |
| VAT Return (DDV-O) | `tax_report` | 36 | **Ported** as structure |
| Payable VAT (IR) | `tax_report_ir` | 37 | **Ported** as structure |
| VAT RC (PD-O) | `tax_report_pd` | 1 | **Ported** as structure |
| Receivable VAT (PR) | `tax_report_pr` | 21 | **Ported** as structure |

`SI_TAX_REPORTS` carries each report's name (en/sl), country and root report
refs, columns and lines with their expressions. `sequence` reproduces Odoo's
XML-loader `auto_sequence` counter (`odoo/tools/convert.py:473-475, 628,
662-666`), `foldability` reproduces `_compute_foldability`
(`account/models/account_report.py:490-502`) with no groupby set, and each
expression records its verbatim formula plus the tax tag names
(`account/models/account_account_tag.py:87-95`) or report line codes
(`account/models/account_report.py:969-992`) it reads.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows and the report loader | **Out of scope**: ORM loading |
| Report engine evaluation, rendering, PDF/XLSX export | **Unknown / not built** |
| Fields the XML does not set (filters, figure types, availability) | **Unknown**: database defaults, no parity claimed |

## Gaps and notes

- `l10n_si` has no tax id or fiscal code validation of its own. The Slovenian
  payment-reference validator belongs to `account/tools/structured_reference.py`
  and is already ported in `packages/addon-account-qr-code-sepa`.
- `l10n_si` declares `account_edi_ubl_cii` but adds no EDI code. Slovenia's
  EAS identifier `9949` and the UBL export decisions live in
  `account_edi_ubl_cii`, outside this package.
- The manifest, `i18n/`, `demo/demo_company.xml`, security and all views are out
  of scope.

Evidence: `odoo-old/addons/l10n_si` at commit 67611077d3ee,
`odoo-old/addons/account/models/account_move.py`,
`odoo-old/addons/account/models/account_journal.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/addons/account/tools/structured_reference.py`,
`odoo-old/odoo/addons/base/models/res_partner.py` and the tests under
`packages/addon-l10n-si/tests/`.