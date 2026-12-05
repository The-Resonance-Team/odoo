# Americas localization storage map (slice S23)

> Later changes to this slice are explained in [storage map status](README.md#storage-map-status).

Slice S23 is the tenth family of the stack part 2. It ports the deferred tier 10 to 13 schema of 14 Latin American localization addons that slice S10 deferred:
`l10n_co` and `l10n_latam_invoice_document` (tier 10), `l10n_ar`, `l10n_br`, `l10n_cl`, `l10n_do`, `l10n_ec`, `l10n_pa`, `l10n_pe` and `l10n_uy` (11), `l10n_ar_stock`, `l10n_ar_withholding` and `l10n_ec_sale` (12), `l10n_ar_website_sale` (13).
The slice stores data only. It does not build a chart of accounts, call AFIP/ARCA, SRI, SII or SUNAT, issue or cancel a fiscal document, or compute a tax, and a mapped field does not establish import support or Odoo behavior parity.
Charts of accounts and taxes are deployment data, not tables.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006), so core
tables gain no `l10n_*` column; new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: S23 slice. The current addon/tier contract is in [`prisma/addons.json`](../prisma/addons.json) and is checked by [`addon-tiers.test.ts`](../tests/addon-tiers.test.ts).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the reference profile.

## New tables (9)

9 tables with an `id` and 0 relation tables.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `l10n_latam_document_type` | `L10nLatamDocumentType` | l10n_latam_invoice_document (10) | 11 |
| `l10n_ar_afip_responsibility_type` | `L10nArAfipResponsibilityType` | l10n_ar (11) | 7 |
| `l10n_ar_arca_activity` | `L10nArArcaActivity` | l10n_ar (11) | 5 |
| `l10n_br_zip_range` | `L10nBrZipRange` | l10n_br (11) | 6 |
| `l10n_ec_sri_payment` | `L10nEcSriPayment` | l10n_ec (11) | 7 |
| `l10n_pa_res_city_corregimiento` | `L10nPaResCityCorregimiento` | l10n_pa (11) | 6 |
| `l10n_pe_res_city_district` | `L10nPeResCityDistrict` | l10n_pe (11) | 6 |
| `l10n_ar_earnings_scale` | `L10nArEarningsScale` | l10n_ar_withholding (12) | 4 |
| `l10n_ar_earnings_scale_line` | `L10nArEarningsScaleLine` | l10n_ar_withholding (12) | 6 |

## Sidecars (35, 69 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `res_partner` | `PartnerL10nCo` | l10n_co (10) | 2 |
| `account_journal` | `AccountJournalL10nLatamInvoiceDocument` | l10n_latam_invoice_document (10) | 1 |
| `account_move` | `AccountMoveL10nLatamInvoiceDocument` | l10n_latam_invoice_document (10) | 1 |
| `account_move_line` | `AccountMoveLineL10nLatamInvoiceDocument` | l10n_latam_invoice_document (10) | 1 |
| `account_account` | `AccountAccountL10nAr` | l10n_ar (11) | 1 |
| `account_journal` | `AccountJournalL10nAr` | l10n_ar (11) | 4 |
| `account_move` | `AccountMoveL10nAr` | l10n_ar (11) | 3 |
| `l10n_latam_document_type` | `L10nLatamDocumentTypeL10nAr` | l10n_ar (11) | 2 |
| `res_company` | `CompanyL10nAr` | l10n_ar (11) | 2 |
| `res_country` | `CountryL10nAr` | l10n_ar (11) | 4 |
| `res_currency` | `CurrencyL10nAr` | l10n_ar (11) | 1 |
| `res_partner` | `PartnerL10nAr` | l10n_ar (11) | 5 |
| `uom_uom` | `UnitOfMeasureL10nAr` | l10n_ar (11) | 1 |
| `account_journal` | `AccountJournalL10nBr` | l10n_br (11) | 1 |
| `res_company` | `CompanyL10nBr` | l10n_br (11) | 1 |
| `res_partner` | `PartnerL10nBr` | l10n_br (11) | 3 |
| `res_partner_bank` | `PartnerBankAccountL10nBr` | l10n_br (11) | 1 |
| `l10n_latam_document_type` | `L10nLatamDocumentTypeL10nCl` | l10n_cl (11) | 1 |
| `res_country` | `CountryL10nCl` | l10n_cl (11) | 3 |
| `res_currency` | `CurrencyL10nCl` | l10n_cl (11) | 2 |
| `res_partner` | `PartnerL10nCl` | l10n_cl (11) | 2 |
| `uom_uom` | `UnitOfMeasureL10nCl` | l10n_cl (11) | 1 |
| `account_move` | `AccountMoveL10nDo` | l10n_do (11) | 2 |
| `account_journal` | `AccountJournalL10nEc` | l10n_ec (11) | 3 |
| `account_move` | `AccountMoveL10nEc` | l10n_ec (11) | 1 |
| `l10n_latam_document_type` | `L10nLatamDocumentTypeL10nEc` | l10n_ec (11) | 1 |
| `res_city` | `CityL10nPa` | l10n_pa (11) | 1 |
| `res_partner` | `PartnerL10nPa` | l10n_pa (11) | 2 |
| `res_city` | `CityL10nPe` | l10n_pe (11) | 1 |
| `res_partner` | `PartnerL10nPe` | l10n_pe (11) | 3 |
| `stock_picking` | `StockPickingL10nArStock` | l10n_ar_stock (12) | 3 |
| `stock_picking_type` | `StockPickingTypeL10nArStock` | l10n_ar_stock (12) | 6 |
| `payment_method` | `PaymentMethodL10nEcSale` | l10n_ec_sale (12) | 1 |
| `sale_order` | `SaleOrderL10nEcSale` | l10n_ec_sale (12) | 1 |
| `website` | `WebsiteL10nArWebsiteSale` | l10n_ar_website_sale (13) | 1 |

## Not ported

- Tax-blocked tables (Q6): `l10n_ar_afip_reponsibility_type_fiscal_pos_rel` (`l10n_ar`, relation to `account_fiscal_position`; later stored by the tax-schema follow-up (`t15_website_event_booth_sale_exhibitor__account_tax*`)) and `l10n_ar_partner_tax` (`l10n_ar_withholding`, required `tax_id` to `account_tax`; later stored by the tax-schema follow-up (`t15_website_event_booth_sale_exhibitor__account_tax*`); 6 report rows).
- Tax-linked columns (Q6, 22 entries): columns the addons add to `account_tax`, `account_tax_group` and `account_fiscal_position`, which were omitted at the time of this slice. Earlier tax omissions were superseded by the tax-schema follow-up (`t15_website_event_booth_sale_exhibitor__account_tax*`); see [the current tax map](schema-tax-map.md).
  - `account_tax_group.l10n_ar_tribute_afip_code` -> `account.tax.group`
  - `account_tax_group.l10n_ar_vat_afip_code` -> `account.tax.group`
  - `account_tax_group.l10n_ec_type` -> `account.tax.group`
  - `account_tax.l10n_ar_code` -> `account.tax`
  - `account_tax.l10n_ar_minimum_threshold` -> `account.tax`
  - `account_tax.l10n_ar_non_taxable_amount` -> `account.tax`
  - `account_tax.l10n_ar_scale_id` -> `account.tax`
  - `account_tax.l10n_ar_state_id` -> `account.tax`
  - `account_tax.l10n_ar_withholding_tax_type` -> `account.tax`
  - `account_tax.amount_mva` -> `account.tax`
  - `account_tax.base_reduction` -> `account.tax`
  - `account_tax.tax_discount` -> `account.tax`
  - `account_tax.l10n_cl_sii_code` -> `account.tax`
  - `account_tax.l10n_do_isr_type` -> `account.tax`
  - `account_tax.l10n_ec_code_applied` -> `account.tax`
  - `account_tax.l10n_ec_code_ats` -> `account.tax`
  - `account_tax.l10n_ec_code_base` -> `account.tax`
  - `account_tax.l10n_pe_edi_isc_type` -> `account.tax`
  - `account_tax.l10n_pe_edi_tax_code` -> `account.tax`
  - `account_tax.l10n_pe_edi_unece_category` -> `account.tax`
  - `account_tax.l10n_uy_tax_category` -> `account.tax`
  - `account_fiscal_position.l10n_br_fp_type` -> `account.fiscal.position`
- Not in the live capture (1 report row): `res_partner_bank.account_type` (`l10n_ar` adds the `cbu` value to an existing selection).
- Cross-table key not ported: `account_move` partial unique indexes `_unique_name` and `_unique_name_latam` of `l10n_latam_invoice_document` (columns in the `AccountMoveL10nLatamInvoiceDocument` sidecar and in the owner table).
- The `@api.constrains` rules of the family (VAT and document number formats, zip range overlap) are not ported.

## Credentials (ADR 0009)

None. The addons of the family add no credential column the server reads back.

## Indexes and constraints

- 13 new CHECKs: 5 closed selections, 7 jsonb object checks on translated columns and 1 copied from an Odoo SQL constraint (`l10n_ar_arca_activity`: `LENGTH(code) <= 6`).
- 8 unique keys: `l10n_ar_afip_responsibility_type (name)` and `(code)`, `l10n_ar_arca_activity (code)`, `l10n_br_zip_range (start)` and `("end")`,
  `l10n_pa_res_city_corregimiento (city_id, name)` and `(l10n_pa_code)`, and `CityL10nPa (l10n_pa_code)` (sidecar of `res_city`).
- 1 trigram index (Q4): `l10n_ar_afip_responsibility_type.name` (migration `t11_l10n_ar__trigram_indexes`).
