# Localization storage map (slice S10)

> Later changes to this slice are explained in [storage map status](README.md#storage-map-status).

Slice S10 of the port stack covers the 237 localization addons (`l10n_*` and a few helpers). Only the 58 addons at tier 9 and below
are mapped here. The other 179 sit at tier 10 and above and are deferred (S2 decision 2, resolved in S11 by zero-padded tiers).
The slice stores data only. It does not compute taxes, load charts of accounts, build e-invoice documents, call government
services or validate national identifiers. A mapped field does not establish import support or Odoo behavior parity.

Localization rules applied (user decisions, not reopened): core stays clean, so no country column is added to `Company` or `Partner`;
every addon column on a core table lives in that addon's sidecar (ADR 0006); each country is an addon folder
`prisma/models/<addon>/`; charts of accounts, tax templates and fiscal positions are deployment data, not schema. The four priority
countries are Vietnam (`l10n_vn`), China (`l10n_cn`), United Kingdom (`l10n_uk`) and United States (`l10n_us`). In this slice they
resolve as follows: `l10n_cn` (balance deduction table plus sidecars) and `l10n_us` (county table plus sidecars) are mapped;
`l10n_uk` (tier 9) owns no stored column, so it needs no schema. `l10n_vn` (tier 10) adds two columns (`account_move.l10n_vn_e_invoice_number`,
`res_partner_bank.proxy_type`) and `l10n_vn_edi_viettel` (tier 11) adds more: both are deferred with the other tier 10 and above addons.
Vietnam therefore has no stored data in this slice, which is an open decision (see the S10 entry in the [compatibility ledger](../../../docs/diff/schema-port-stack-s01-s10.md)).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: S10 slice. The current addon/tier contract is in [`prisma/addons.json`](../prisma/addons.json) and is checked by [`addon-tiers.test.ts`](../tests/addon-tiers.test.ts).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; no S10 addon is in
  the reference profile.

## New tables (8)

| Odoo table | Rewrite model | Addon | Columns |
| --- | --- | --- | ---: |
| `account_move_l10n_id_qris_transaction_rel` | `AccountMoveL10nIdQrisTransaction` | l10n_id | 2 |
| `l10n_cn_balance_deduction` | `L10nCnBalanceDeduction` | l10n_cn | 15 |
| `l10n_id_qris_transaction` | `L10nIdQrisTransaction` | l10n_id | 11 |
| `l10n_ke_item_code` | `L10nKeItemCode` | l10n_ke | 6 |
| `l10n_latam_check` | `L10nLatamCheck` | l10n_latam_check | 14 |
| `l10n_latam_check_account_payment_rel` | `L10nLatamCheckAccountPayment` | l10n_latam_check | 2 |
| `l10n_tr_tax_office` | `L10nTrTaxOffice` | l10n_tr | 6 |
| `l10n_us_res_county` | `L10nUsResCounty` | l10n_us | 5 |

## Sidecars (26, 39 columns)

Column counts exclude the key column.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_journal` | `AccountJournalL10nTr` | l10n_tr (9) | 1 |
| `account_move` | `AccountMoveL10nAccountWithholdingTax` | l10n_account_withholding_tax (9) | 2 |
| `account_move` | `AccountMoveL10nCn` | l10n_cn (9) | 3 |
| `account_move` | `AccountMoveL10nKe` | l10n_ke (9) | 2 |
| `account_move` | `AccountMoveL10nKr` | l10n_kr (9) | 2 |
| `account_move` | `AccountMoveL10nRs` | l10n_rs (9) | 1 |
| `account_move_line` | `AccountMoveLineL10nCn` | l10n_cn (9) | 2 |
| `account_payment` | `AccountPaymentL10nAccountWithholdingTax` | l10n_account_withholding_tax (9) | 1 |
| `product_template` | `ProductTemplateL10nTr` | l10n_tr (9) | 1 |
| `res_city` | `CityL10nUs` | l10n_us (3) | 1 |
| `res_company` | `CompanyL10nAccountWithholdingTax` | l10n_account_withholding_tax (9) | 1 |
| `res_company` | `CompanyL10nAu` | l10n_au (9) | 2 |
| `res_company` | `CompanyL10nCn` | l10n_cn (9) | 3 |
| `res_company` | `CompanyL10nDin5008` | l10n_din5008 (9) | 1 |
| `res_company` | `CompanyL10nFr` | l10n_fr (1) | 2 |
| `res_company` | `CompanyL10nGccInvoice` | l10n_gcc_invoice (9) | 1 |
| `res_company` | `CompanyL10nMx` | l10n_mx (9) | 2 |
| `res_company` | `CompanyL10nSk` | l10n_sk (9) | 2 |
| `res_partner` | `PartnerL10nCa` | l10n_ca (9) | 1 |
| `res_partner` | `PartnerL10nEuAccountVies` | l10n_eu_account_vies (9) | 1 |
| `res_partner` | `PartnerL10nKr` | l10n_kr (9) | 1 |
| `res_partner` | `PartnerL10nSk` | l10n_sk (9) | 1 |
| `res_partner` | `PartnerL10nTr` | l10n_tr (9) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nId` | l10n_id (9) | 2 |
| `res_partner_bank` | `PartnerBankAccountL10nUs` | l10n_us (3) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nUsAccount` | l10n_us_account (9) | 1 |

## Stored by the tax-schema follow-up

- Tax-linked items, now stored by the tax-schema follow-up (`t15_website_event_booth_sale_exhibitor__account_tax*`): `account_payment_withholding_line`
  (foreign keys to `account_tax`, `l10n_account_withholding_tax`, tier 9) and the 11 columns that tier 9 and lower `l10n_*` addons add to `account_tax`
  (6 from `l10n_us_account`, 2 from `l10n_account_withholding_tax`, 2 from `l10n_mx`, 1 from `l10n_ke`), stored as sidecars. `l10n_ar_partner_tax`
  (foreign key to `account_tax`) and `l10n_gr_edi_preferred_classification` (foreign key to `account_fiscal_position`) are stored too.
  See [the tax map](schema-tax-map.md).

## Not ported

- 179 addons at tier 10 and above, including 72 new tables, such as `l10n_ar`, `l10n_br`, `l10n_in`, `l10n_it_edi`, the Spanish and Polish e-invoicing addons.
- Columns already stored or not in the live capture: `account_move.amount_residual`, `account_move.narration`, `account_payment.amount`,
  `account_payment.outstanding_account_id` (already in the existing models), `res_partner_bank.account_type` (not in `c2-columns.csv`).
- Charts of accounts, tax templates, fiscal position templates, banks, states and other XML data: deployment data, not stored here.

## Constraints

- 7 new CHECKs: closed selections (`issue_state`, `voucher_type`, `tax_rate`, `l10n_us_bank_account_type`, `withhold`,
  `l10n_cn_differential_taxation_method`) and one jsonb object check (`L10nTrTaxOffice.name`).
- One partial unique index, `l10n_latam_check__unique` on `(name, payment_method_line_id) WHERE outstanding_line_id IS NOT NULL`.
- `@api.constrains` rules are not ported (`l10n_latam_check` amount and issuer VAT, `l10n_cn` deduction amounts, `l10n_id` model).
