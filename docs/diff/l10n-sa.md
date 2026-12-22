# Saudi Arabia localization behavior

`packages/addon-l10n-sa` ports the pure, DB-free behavior of Odoo 20's
`l10n_sa` addon (pinned at `odoo-old` commit 67611077d3ee). The only public
entry point is `packages/addon-l10n-sa/index.ts`; every module lives under
`lib/` and is private. The package imports no other package, so it declares no
addon tier.

No ORM model, view, report, asset, access rule or migration is ported. The
functions take plain values and return plain values; where Odoo raises
`UserError` or `ValidationError`, the port throws `SaError` with
`kind: 'user' | 'validation'` and the English Odoo message.

## Chart, tax and account data

`lib/chart-data.json` carries the five CSV data files and the two small data
XML files as typed deployment data (`lib/chart-data.ts`): 244 accounts,
5 tax groups, 2 fiscal positions, 5 depreciation models, 38 taxes (29 percent,
9 division, no group tax), 170 repartition lines, 46 distinct tax tag names and
43 fiscal-position links. The Saudi country VAT label and the A4 paperformat
are included. Every tax group declares `base.sa`.

Only data is carried: the package creates no rows, so the chart is not usable
for posting and no tax computation is claimed. Translated values keep the CSV
language suffix (`en_US` for a plain cell, `ar` for `@ar`); empty cells stay
null instead of an inferred Odoo default.

## Chart-template defaults

`saChartTemplateDefaults()` returns the mapping of `template_sa.py` as
`SaChartTemplateDefaults`: `codeDigits` `'6'`, 24 company fields, the three
SA general journals (Tax Adjustments, IFRS 16, Zakat) plus the bank default
account, and 9 account defaults. Values are literal, translated text or an
xmlid ref tagged with its target model. Every target is checked against the
chart bundle and an unknown one throws `unknown_template_default_target`.

Schema gaps (exposed as `schemaGaps`): `CompanyAccount` has no
`deferred_expense_account_id` or `deferred_revenue_account_id`, and
`AccountAccount` has no `asset_depreciation_account_id` or
`asset_expense_account_id`, so those 18 source defaults have no column in the
pinned schema. `Partner.additionalIds` is the schema column behind Odoo's
`additional_identifiers`.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo source or its tests; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_sa_invoice_type` | `l10n_sa/models/account_move.py:24-30` | `computeInvoiceType` | **Ported, verified** for company/individual, draft recompute, posted keep and non-SA/non-sale null. The stored field and its `commercial_partner_id.is_company` dependency are not modelled. |
| `_get_name_invoice_report` | `account_move.py:32-37` | `invoiceReportXmlid` | **Ported, verified** for SA (the l10n_sa report xmlid) and non-SA (null = super). |
| `_l10n_gcc_get_invoice_title` | `account_move.py:39-47` | `gccInvoiceTitle` | **Ported, verified** for simplified, tax and non-SA (null = the l10n_gcc_invoice super). Translations are not ported: the English source string is returned. |
| `_l10n_sa_is_phase_1_applicable` (account.move) | `account_move.py:50-52` | `isPhase1ApplicableForMove` | **Ported, verified** for posted and draft. |
| `_compute_show_delivery_date` | `account_move.py:55-60` | `computeShowDeliveryDate` | **Ported, verified** for SA sale/non-sale and non-SA (null = super). |
| `_compute_show_l10n_sa_reason` | `account_move.py:63-66` | `computeShowL10nSaReason` | **Ported, verified** for refund, debit-note invoice, plain invoice and non-SA. |
| `_post` (SA write values) | `account_move.py:68-78` | `postWriteValues` | **Ported, verified** for missing/present confirmation datetime and delivery date and for non-SA/non-sale. The `write` itself and `_post`'s super call are not modelled. |
| `get_l10n_sa_confirmation_datetime_sa_tz` | `account_move.py:80-82` | `formatConfirmationDatetimeInRiyadh` | **Ported**; the babel format `Y-MM-dd\\nHH:mm:ss` is reproduced with Intl (the pattern itself comes from zatca_mixin.py:76-77). |
| `_get_l10n_sa_totals` | `account_move.py:84-89` | `getL10nSaTotals` | **Ported, verified** as a field projection. |
| `_l10n_sa_is_legal` | `account_move.py:91-94` | `isZatcaLegal` | **Ported, verified** for each conjunct. |
| `_get_normalized_l10n_sa_confirmation_datetime` | `account_move.py:96-105` | `normalizeConfirmationDatetime` | **Ported, verified** against the three frozen-time Odoo tests (future date rejected, past date, today capped) plus an earlier-time case. `now` is injected instead of frozen; seconds resolution, no microseconds. |
| `write` (confirmation datetime) | `account_move.py:107-115` | `renormalizeOnInvoiceDateWrite` | **Ported, verified** for an invoice-date write and no stored datetime. The ORM write and its filter are the caller's. |
| `_get_discount_amount` | `account_move_line.py:7-11` | `getDiscountAmount` | **Ported, verified** with both Odoo test vectors and a zero quantity. |
| `_unlink_except_posted_pdf_invoices` and `_get_posted_pdf_moves_to_check` | `ir_attachment.py:9-27` | `invoicePdfMoveResIds`, `postedPdfMovesToCheck`, `restrictedPostedPdfMoves`, `postedPdfUnlinkErrorMessage` | **Ported, verified** for attachment selection, deduplication, deleted moves, the SA/posted filter, the exact UserError message and the allowed case. `@api.ondelete` wiring is not modelled. |
| `_prepare_default_values` (debit note) | `wizard/account_debit_note.py:10-13` | `debitNoteValues` | **Ported, verified** as the reason merge. |
| `_prepare_default_reversal` | `wizard/account_move_reversal.py:10-13` | `reversalValues` | **Ported, verified** as the reason merge. |

## ZATCA Phase 1 QR

`buildZatcaPhase1Qr` assembles the five TLV fields (seller display name, VAT,
timestamp in Asia/Riyadh, absolute total and absolute VAT total with
`float_repr(..., 2)`) and base64-encodes them; `encodeQrField` is the
tag/length/UTF-8 byte encoding and `isPhase1Applicable` / `computeQrCodeStr`
reproduce the applicability branch. `ADJUSTMENT_REASONS` carries the five
ZATCA adjustment reasons used by the mixin and both wizards.

The golden payload in `tests/zatca.test.ts` decodes to
`01 17 "My Saudi Arabia Company" 02 0f "399999999900003"
03 13 "2026-06-15T17:00:00" 04 07 "1150.50" 05 06 "150.07"`. The last field is
`150.07` for a 150.075 tax total: `float_repr` rounds only to decide zero and
then formats the binary value with `"%.2f"` (`odoo/tools/float_utils.py:313-329`).
The rounding helper is a private port of Odoo's HALF-UP `float_round`.

## Tax report structures

`lib/tax-report-data.json` carries both XML reports as typed data
(`lib/tax-report.ts`): the VAT Return (2 columns, 18 lines, 22 expressions,
sequences from `auto_sequence="1"`: report 10, columns 20-30, lines 40-210) and
the Withholding Return (2 columns, 25 lines, 50 expressions, no sequence
because its XML sets no `auto_sequence`). Foldability follows Odoo's
`_compute_foldability`; explicit XML values win.

Formulas stay verbatim. `taxTagNameOfExpression` and
`aggregationLineCodesOfExpression` expose what a formula reads, and
`missingTaxTags` / `missingReportLineCodes` check the references. The reports
read 48 tax tags: the 46 of the tax bundle plus `14(T)` and `15(T)`, which no
tax repartition line defines (corrections and credit carried forward). Every
aggregation line code exists in its report.

No report engine consumes these rows, and report rendering, PDF/XML export and
the UI are not built.

## Verified versus unknown

Verified by `packages/addon-l10n-sa/tests/` (77 tests, 237 expects):

- every chart count, the 15% sale tax lines, the withholding division/-100%
  lines, the reverse-charge split, fiscal positions, depreciation models,
  country label and paperformat;
- every template default, all 18 schema gaps, and the fail-closed account and
  tax cases;
- the three Odoo datetime vectors, the invoice-type branches and the
  identifier, QR, attachment, discount and wizard helpers;
- both report shapes and formula reference checks.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordsets, access rules, company context
  and translations.
- The invoice report QWeb templates, views, assets, paperformat consumption,
  the demo partners/invoices and the migration scripts.
- ZATCA Phase 2 (the `l10n_sa_edi` addon) and any certificate, signing or
  clearance behavior.
- Applying the chart-template defaults to rows, and the full chart as a
  posting-ready chart of accounts.
- The exact language key behind the CSV `@ar` suffix, and Odoo's default
  `sequence` values for the Withholding Return.

Evidence: `odoo-old/addons/l10n_sa/` at commit 67611077d3ee (models,
tools, wizard, data/template, data XML, tests), `odoo/tools/float_utils.py`,
`odoo/tools/partner_identifiers.py`, `docs/diff/tax.md` and the tests under
`packages/addon-l10n-sa/tests/`.
