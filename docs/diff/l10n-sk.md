# Slovakia localization behavior

`packages/addon-l10n-sk` ports the pure, DB-free behavior of Odoo 20's
`l10n_sk` (odoo-old @ `67611077d3ee`). The public entry point is
`packages/addon-l10n-sk/index.ts`; the generated deployment data lives in
`lib/bundle.json` and `lib/report-bundle.json`, with typed surfaces in
`lib/bundle.ts` and `lib/report.ts`. Recordsets, ORM fields, QWeb views,
report rendering and the chart loader are not ported, so no database or
endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo source or its test vectors.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_sk_template_data` | `l10n_sk/models/template_sk.py:10-13` | `skChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'6'`. |
| `_get_sk_res_company` | `l10n_sk/models/template_sk.py:16-39` | `skChartTemplateDefaults().company` | **Ported, verified** for all 19 defaults and their xmlid targets. Writing them to res.company sidecars is out of scope (the loader stays in the ledger). |
| `_get_sk_account_account` | `l10n_sk/models/template_sk.py:42-117` | `skChartTemplateDefaults().accounts` | **Ported, verified** for all 20 account mappings (depreciation/expense and stock accounts). |
| `_l10n_sk_encode_pay_by_square` | `l10n_sk/models/res_bank.py:26-45` | `skPayBySquareFrame` | **Ported except compression.** CRC-32 little-endian, the 4-byte header and unpadded base32hex are verified by decoding all five Odoo reference codes. Raw LZMA1 compression is a **Gap**: Bun and Node ship no LZMA codec, so the compressor is injected and `SK_PAY_BY_SQUARE_LZMA1_FILTER` carries the exact filter settings (lc=3, lp=0, pb=2, dict=128 KiB). |
| `_get_qr_vals` (sk_qr branch) | `l10n_sk/models/res_bank.py:47-86` | `skPayBySquarePaymentData`, `formatSkQrAmount`, `skPayBySquareDueDate`, `skPayBySquareVariableSymbol` | **Ported, verified** against the invoice vector (19 fields, amount, due date, variable symbol, payment note, IBAN, BIC) and the minimal reference vector; tab replacement, 140/70 code-point truncation and the optional due date are covered. The non-SK `super()` dispatch is not modelled. |
| `_get_qr_code_generation_params` | `l10n_sk/models/res_bank.py:88-98` | `skQrGenerationParams` | **Ported, verified** for barcode type QR, quiet 0, 128x128 and the encoded value. QR image rendering is out of scope. |
| `_get_error_messages_for_qr` | `l10n_sk/models/res_bank.py:100-111` | `skQrErrorMessage` | **Ported, verified** for non-SK country, non-EUR currency and non-IBAN account, alone and joined by CRLF. Returns Odoo's English source strings instead of raising `UserError`; the `_()` translation is not ported. |
| `_check_for_qr_code_errors` | `l10n_sk/models/res_bank.py:113-118` | `skQrGenerationError` | **Ported, verified** for missing holder and partner names and for a holder name alone. |
| `_get_available_qr_methods` | `l10n_sk/models/res_bank.py:120-127` | `skAvailableQrMethod` | **Ported, verified**: appends `('sk_qr', 'PAY by square', 15)`. The base method list is not modelled. |
| `_generate_qr_code` | `l10n_sk/models/account_move.py:20-31` | `skQrDueDateContext` | **Ported** for the context forwarding. The invoice QR generation itself is out of scope. |
| `_compute_taxable_supply_date` | `l10n_sk/models/account_move.py:9-13` | `skTaxableSupplyDate` | **Ported, verified** for the SK fallback to the invoice date, an existing date and non-SK moves. The `super()` compute from other move fields is not modelled; the input is its result. |
| `_compute_show_taxable_supply_date` | `l10n_sk/models/account_move.py:15-18` | `skShowTaxableSupplyDate` | **Ported, verified** for SK and non-SK. |
| `_inverse_income_tax_id` | `l10n_sk/models/res_company.py:12-15` | `skIncomeTaxIdInverse` | **Ported** as the write decision (set/remove/none). `_set_additional_identifier`'s validation, normalization and sibling deduction are base behavior and a **Gap** here; the JSON column write is out of scope. |
| `_inverse_additional_identifiers` | `l10n_sk/models/res_partner.py:11-15` | `skCompanyIncomeTaxIdFromIdentifier` | **Ported** as the per-company decision. The ORM search over companies and the write are out of scope. |
| report template `ID:` / trade registry / `Tax ID:` lines | `l10n_sk/views/report_invoice.xml:6-26`, `views/report_template.xml:5-31` | `skInvoiceEnterpriseNumberVisible`, `skInvoiceTradeRegistryVisible`, `skLayoutEnterpriseNumberVisible`, `skLayoutIncomeTaxIdVisible`, `skLayoutHideVatRegistryInAddressList` | **Ported, verified** for the country gates (company country for the invoice, fiscal country for the layout). QWeb rendering is out of scope. |
| `sanitize_account_number` (base helper used by the QR) | `odoo/addons/base/models/res_partner_bank.py:8-11` | `sanitizeAccountNumber` | **Ported, verified** for spaced/hyphenated IBANs. Python's `\\W` is Unicode-aware while the JS regex is ASCII-only; exact for IBANs, unknown for non-ASCII input. |

## Chart and tax data

`generate/bundle.ts` reads the five template CSV files and emits
`lib/bundle.json`: 391 accounts, 4 tax groups, 47 taxes with 194 repartition
lines, 58 distinct tax tag names, 5 fiscal positions, 6 depreciation models,
40 tax/fiscal-position links and 30 account/tax links. Parsing mirrors
`account.chart.template._parse_csv` (chart_template.py:1347-1400); every
cross reference is checked by the generator and again by
`tests/bundle.test.ts`. Loading the rows into the database is out of scope.

## VAT return structure

`generate/report.ts` reads `data/tax_report.xml` and emits
`lib/report-bundle.json`: 1 report (`l10n_sk_vat_report`, DPHv25), 2 columns,
72 lines and 75 expressions (58 tax_tags, 12 aggregation, 5 external),
flattened in document order with parent links. `hierarchyLevel` and
`foldability` reproduce the Odoo computes; the XML sets no sequence and has no
`auto_sequence`, so order is the document order (convert.py:628, :660-666).
The report engine, its rendering and the tags themselves are out of scope.
`tests/report.test.ts` checks parent/child order, level and foldability
invariants, that every aggregation term names a known line code, and that the
58 tax tag references are exactly the tag names of the tax bundle.

## Unknown or not implemented

- ORM fields, compute/store wiring, recordsets, access rules, company
  context, translations and the JSON identifier columns.
- Chart-template loading and the res.company/account journalling sidecars.
- Views, QWeb reports, demo data, access rules, i18n and the
  `migrations/1.1/pre-migrate.py` SQL migration.
- LZMA1 compression (injected), and therefore the exact encoded QR strings
  from the Odoo test: the data model, CRC, header and base32hex around the
  compressed payload are what the tests verify.
- `BaseDocumentLayout` related fields (`res_company.py:18-23`): pure ORM
  related-field declarations.
- No SK-specific VAT or fiscal-code validator exists in this addon (the
  `income_tax_id`/SK_TIN synchronization above is all it ships); Odoo's
  `check_vat_sk` lives in `base_vat`, outside this addon, and is not ported.
- The `trade_registry` and `income_tax_id` columns themselves: storage and
  views are out of scope; only the decisions that read them are ported.

## Evidence

`odoo-old/addons/l10n_sk/{models,data,views,__manifest__.py}`, the Odoo
`tests/test_l10n_sk_qr_code.py` vectors, and the tests under
`packages/addon-l10n-sk/tests/`.
