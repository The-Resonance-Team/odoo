# European localization storage map (slice S22)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S22 is the ninth family of the stack part 2. It ports the deferred tier 10 to 13 schema of 51 European localization addons that slice S10 deferred
(`l10n_be` to `l10n_si` at tier 10, the Spanish, French, Greek, Italian, Polish and Romanian e-invoice addons at tiers 11 to 13).
The slice stores data only. It does not build a chart of accounts, call any tax authority API (SII, TicketBAI, Veri*factu, myDATA, KSeF, e-Fatture, MER, NAV, SEF, ANAF),
issue, sign or cancel an e-invoice, or compute a tax, and a mapped field does not establish import support or Odoo behavior parity.
Charts of accounts and taxes are deployment data, not tables.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006), so core
tables (`Company`, `Partner`, `AccountMove`, `AccountJournal`, `PosOrder`, `StockPicking`, ...) gain no `l10n_*` column; new tables carry the exact Odoo table name through `@@map` (Q5) and keep their
Prisma identifier; sidecars keep the Prisma model name as the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 51 addons of family s22 in `families.json` (local workflow notes, not committed) (28 deferred tables, 520 report rows).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the reference profile.

## New tables (27)

23 tables with an `id` and 4 relation tables.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `l10n_cz_tax_office` | `L10nCzTaxOffice` | l10n_cz (10) | 7 |
| `nemhandel_response` | `NemhandelResponse` | l10n_dk (10) | 7 |
| `l10n_hr_edi_addendum` | `L10nHrEdiAddendum` | l10n_hr_edi (10) | 17 |
| `l10n_hr_kpd_category` | `L10nHrKpdCategory` | l10n_hr_edi (10) | 6 |
| `l10n_hr_tax_category` | `L10nHrTaxCategory` | l10n_hr_edi (10) | 9 |
| `l10n_pl_bank_account_verification` | `L10nPlBankAccountVerification` | l10n_pl (10) | 11 |
| `l10n_pl_l10n_pl_tax_office` | `L10nPlL10nPlTaxOffice` | l10n_pl (10) | 5 |
| `l10n_es_edi_facturae_ac_role_type` | `L10nEsEdiFacturaeAcRoleType` | l10n_es_edi_facturae (11) | 5 |
| `l10n_es_edi_facturae_ac_role_type_res_partner_rel` | `L10nEsEdiFacturaeAcRoleTypeResPartner` | l10n_es_edi_facturae (11) | 2 |
| `l10n_es_edi_sii_document` | `L10nEsEdiSiiDocument` | l10n_es_edi_sii (11) | 8 |
| `account_move_tbai_reversed_moves` | `AccountMoveTbaiReversedMoves` | l10n_es_edi_tbai (11) | 2 |
| `l10n_es_edi_tbai_document` | `L10nEsEdiTbaiDocument` | l10n_es_edi_tbai (11) | 11 |
| `l10n_es_edi_verifactu_document` | `L10nEsEdiVerifactuDocument` | l10n_es_edi_verifactu (11) | 12 |
| `l10n_es_edi_verifactu_issuer` | `L10nEsEdiVerifactuIssuer` | l10n_es_edi_verifactu (11) | 7 |
| `l10n_es_deca_picking_attachment_rel` | `L10nEsDecaPickingAttachment` | l10n_es_stock (11) | 2 |
| `l10n_fr_pdp_reports_flow` | `L10nFrPdpReportsFlow` | l10n_fr_pdp (11) | 18 |
| `sent_account_move__pdp_flow` | `SentAccountMovePdpFlow` | l10n_fr_pdp (11) | 2 |
| `account_sale_closing` | `AccountSaleClosing` | l10n_fr_pos_cert (11) | 14 |
| `l10n_gr_edi_document` | `L10nGrEdiDocument` | l10n_gr_edi (11) | 11 |
| `l10n_it_ddt` | `L10nItDdt` | l10n_it_edi (11) | 5 |
| `l10n_it_document_type` | `L10nItDocumentType` | l10n_it_edi (11) | 6 |
| `l10n_ro_cpv_code` | `L10nRoCpvCode` | l10n_ro_edi (11) | 5 |
| `l10n_ro_edi_document` | `L10nRoEdiDocument` | l10n_ro_edi (11) | 10 |
| `l10n_fr_pdp_late_payment_penalty_rate` | `L10nFrPdpLatePaymentPenaltyRate` | l10n_fr_pdp_penalty_rate (12) | 5 |
| `l10n_it_edi_doi_declaration_of_intent` | `L10nItEdiDoiDeclarationOfIntent` | l10n_it_edi_doi (12) | 17 |
| `l10n_pl_edi_batch_download` | `L10nPlEdiBatchDownload` | l10n_pl_edi_batch (12) | 9 |
| `l10n_pl_edi_batch_part` | `L10nPlEdiBatchPart` | l10n_pl_edi_batch (12) | 8 |

## Sidecars (97, 321 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_journal` | `AccountJournalL10nBgLedger` | l10n_bg_ledger (10) | 3 |
| `account_move` | `AccountMoveL10nBgLedger` | l10n_bg_ledger (10) | 2 |
| `res_partner_bank` | `PartnerBankAccountL10nCh` | l10n_ch (10) | 1 |
| `res_company` | `CompanyL10nCz` | l10n_cz (10) | 5 |
| `res_company` | `CompanyL10nDe` | l10n_de (10) | 2 |
| `account_edi_proxy_client_user` | `AccountEdiProxyClientUserL10nDk` | l10n_dk (10) | 1 |
| `account_journal` | `AccountJournalL10nDk` | l10n_dk (10) | 1 |
| `account_move` | `AccountMoveL10nDk` | l10n_dk (10) | 2 |
| `res_company` | `CompanyL10nDk` | l10n_dk (10) | 4 |
| `res_partner` | `PartnerL10nDk` | l10n_dk (10) | 5 |
| `res_company` | `CompanyL10nEe` | l10n_ee (10) | 2 |
| `account_move` | `AccountMoveL10nEs` | l10n_es (10) | 3 |
| `res_company` | `CompanyL10nEs` | l10n_es (10) | 2 |
| `res_company` | `CompanyL10nFrAccount` | l10n_fr_account (10) | 2 |
| `account_journal` | `AccountJournalL10nHrEdi` | l10n_hr_edi (10) | 4 |
| `account_move` | `AccountMoveL10nHrEdi` | l10n_hr_edi (10) | 3 |
| `account_move_line` | `AccountMoveLineL10nHrEdi` | l10n_hr_edi (10) | 1 |
| `product_template` | `ProductTemplateL10nHrEdi` | l10n_hr_edi (10) | 1 |
| `res_company` | `CompanyL10nHrEdi` | l10n_hr_edi (10) | 7 |
| `res_partner` | `PartnerL10nHrEdi` | l10n_hr_edi (10) | 3 |
| `account_move` | `AccountMoveL10nHuEdi` | l10n_hu_edi (10) | 7 |
| `product_template` | `ProductTemplateL10nHuEdi` | l10n_hu_edi (10) | 2 |
| `res_company` | `CompanyL10nHuEdi` | l10n_hu_edi (10) | 7 |
| `res_partner` | `PartnerL10nHuEdi` | l10n_hu_edi (10) | 1 |
| `uom_uom` | `UnitOfMeasureL10nHuEdi` | l10n_hu_edi (10) | 1 |
| `res_company` | `CompanyL10nNl` | l10n_nl (10) | 2 |
| `account_move` | `AccountMoveL10nPl` | l10n_pl (10) | 3 |
| `account_payment` | `AccountPaymentL10nPl` | l10n_pl (10) | 1 |
| `product_template` | `ProductTemplateL10nPl` | l10n_pl (10) | 1 |
| `res_company` | `CompanyL10nPl` | l10n_pl (10) | 1 |
| `res_partner` | `PartnerL10nPl` | l10n_pl (10) | 1 |
| `account_account` | `AccountAccountL10nPt` | l10n_pt (10) | 1 |
| `res_partner` | `PartnerL10nRo` | l10n_ro (10) | 1 |
| `account_move` | `AccountMoveL10nRsEdi` | l10n_rs_edi (10) | 8 |
| `res_company` | `CompanyL10nRsEdi` | l10n_rs_edi (10) | 2 |
| `res_partner` | `PartnerL10nRsEdi` | l10n_rs_edi (10) | 2 |
| `account_journal` | `AccountJournalL10nSe` | l10n_se (10) | 1 |
| `res_partner` | `PartnerL10nSe` | l10n_se (10) | 2 |
| `account_journal` | `AccountJournalL10nDkFik` | l10n_dk_fik (11) | 1 |
| `account_move` | `AccountMoveL10nEsEdiFacturae` | l10n_es_edi_facturae (11) | 5 |
| `res_partner` | `PartnerL10nEsEdiFacturae` | l10n_es_edi_facturae (11) | 3 |
| `uom_uom` | `UnitOfMeasureL10nEsEdiFacturae` | l10n_es_edi_facturae (11) | 1 |
| `account_move` | `AccountMoveL10nEsEdiSii` | l10n_es_edi_sii (11) | 1 |
| `res_company` | `CompanyL10nEsEdiSii` | l10n_es_edi_sii (11) | 3 |
| `account_move` | `AccountMoveL10nEsEdiTbai` | l10n_es_edi_tbai (11) | 4 |
| `res_company` | `CompanyL10nEsEdiTbai` | l10n_es_edi_tbai (11) | 4 |
| `account_move` | `AccountMoveL10nEsEdiVerifactu` | l10n_es_edi_verifactu (11) | 2 |
| `res_company` | `CompanyL10nEsEdiVerifactu` | l10n_es_edi_verifactu (11) | 2 |
| `pos_config` | `PosConfigL10nEsPos` | l10n_es_pos (11) | 1 |
| `pos_order` | `PosOrderL10nEsPos` | l10n_es_pos (11) | 1 |
| `account_move` | `AccountMoveL10nFrFacturxChorusPro` | l10n_fr_facturx_chorus_pro (11) | 3 |
| `hr_leave` | `HrLeaveL10nFrHrHolidays` | l10n_fr_hr_holidays (11) | 1 |
| `res_company` | `CompanyL10nFrHrHolidays` | l10n_fr_hr_holidays (11) | 1 |
| `account_move` | `AccountMoveL10nFrPdp` | l10n_fr_pdp (11) | 9 |
| `account_peppol_response` | `AccountPeppolResponseL10nFrPdp` | l10n_fr_pdp (11) | 7 |
| `res_company` | `CompanyL10nFrPdp` | l10n_fr_pdp (11) | 7 |
| `pos_order` | `PosOrderL10nFrPosCert` | l10n_fr_pos_cert (11) | 4 |
| `res_company` | `CompanyL10nFrPosCert` | l10n_fr_pos_cert (11) | 1 |
| `account_move` | `AccountMoveL10nGrEdi` | l10n_gr_edi (11) | 10 |
| `account_move_line` | `AccountMoveLineL10nGrEdi` | l10n_gr_edi (11) | 6 |
| `product_template` | `ProductTemplateL10nGrEdi` | l10n_gr_edi (11) | 1 |
| `res_company` | `CompanyL10nGrEdi` | l10n_gr_edi (11) | 3 |
| `res_partner` | `PartnerL10nGrEdi` | l10n_gr_edi (11) | 3 |
| `account_move` | `AccountMoveL10nItEdi` | l10n_it_edi (11) | 14 |
| `account_payment_method_line` | `AccountPaymentMethodLineL10nItEdi` | l10n_it_edi (11) | 1 |
| `res_company` | `CompanyL10nItEdi` | l10n_it_edi (11) | 12 |
| `res_partner` | `PartnerL10nItEdi` | l10n_it_edi (11) | 3 |
| `account_move` | `AccountMoveL10nPlEdi` | l10n_pl_edi (11) | 5 |
| `res_company` | `CompanyL10nPlEdi` | l10n_pl_edi (11) | 4 |
| `account_move` | `AccountMoveL10nRoEdi` | l10n_ro_edi (11) | 2 |
| `product_template` | `ProductTemplateL10nRoEdi` | l10n_ro_edi (11) | 1 |
| `res_company` | `CompanyL10nRoEdi` | l10n_ro_edi (11) | 8 |
| `pos_order` | `PosOrderL10nEsEdiTbaiPos` | l10n_es_edi_tbai_pos (12) | 2 |
| `l10n_es_edi_verifactu_document` | `L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos` | l10n_es_edi_verifactu_pos (12) | 1 |
| `pos_order` | `PosOrderL10nEsEdiVerifactuPos` | l10n_es_edi_verifactu_pos (12) | 2 |
| `account_move` | `AccountMoveL10nFrPdpPenaltyRate` | l10n_fr_pdp_penalty_rate (12) | 1 |
| `res_company` | `CompanyL10nFrPdpPenaltyRate` | l10n_fr_pdp_penalty_rate (12) | 2 |
| `l10n_gr_edi_document` | `L10nGrEdiDocumentL10nGrEdiDeliveryNote` | l10n_gr_edi_delivery_note (12) | 1 |
| `stock_move` | `StockMoveL10nGrEdiDeliveryNote` | l10n_gr_edi_delivery_note (12) | 1 |
| `stock_picking` | `StockPickingL10nGrEdiDeliveryNote` | l10n_gr_edi_delivery_note (12) | 14 |
| `account_move` | `AccountMoveL10nGrEdiEInvoo` | l10n_gr_edi_e_invoo (12) | 1 |
| `l10n_gr_edi_document` | `L10nGrEdiDocumentL10nGrEdiEInvoo` | l10n_gr_edi_e_invoo (12) | 7 |
| `account_move` | `AccountMoveL10nItEdiDoi` | l10n_it_edi_doi (12) | 2 |
| `sale_order` | `SaleOrderL10nItEdiDoi` | l10n_it_edi_doi (12) | 2 |
| `sale_order` | `SaleOrderL10nItEdiSale` | l10n_it_edi_sale (12) | 5 |
| `res_company` | `CompanyL10nPlEdiBatch` | l10n_pl_edi_batch (12) | 1 |
| `res_partner` | `PartnerL10nPlEdiJst` | l10n_pl_edi_jst (12) | 1 |
| `account_move` | `AccountMoveL10nPlEdiOffline` | l10n_pl_edi_offline (12) | 5 |
| `res_company` | `CompanyL10nPlEdiOffline` | l10n_pl_edi_offline (12) | 2 |
| `website` | `WebsiteL10nEsWebsiteSale` | l10n_es_website_sale (13) | 1 |
| `res_company` | `CompanyL10nGrEdiEInvooBridge` | l10n_gr_edi_e_invoo_bridge (13) | 1 |
| `stock_picking` | `StockPickingL10nItStockDdt` | l10n_it_stock_ddt (13) | 5 |
| `stock_picking_type` | `StockPickingTypeL10nItStockDdt` | l10n_it_stock_ddt (13) | 1 |
| `delivery_carrier` | `DeliveryCarrierL10nRoEdiStock` | l10n_ro_edi_stock (13) | 1 |
| `l10n_ro_edi_document` | `L10nRoEdiDocumentL10nRoEdiStock` | l10n_ro_edi_stock (13) | 4 |
| `stock_picking` | `StockPickingL10nRoEdiStock` | l10n_ro_edi_stock (13) | 13 |
| `stock_picking_batch` | `StockPickingBatchL10nRoEdiStock` | l10n_ro_edi_stock (13) | 13 |

## Not ported

- Tax-blocked tables (Q6): `l10n_gr_edi_preferred_classification` (`l10n_gr_edi`) has the required column `fiscal_position_id` to `account_fiscal_position`, which is blocked, so the table is not created (7 report rows).
- Tax-linked columns (Q6, 20 report rows): 18 columns that the addons add to `account_tax` (the table is blocked) and 2 columns of `res_company` that point at blocked tables
  (`l10n_it_edi_doi_fiscal_position_id`, `l10n_it_edi_doi_tax_id`). The 20 blocked tables and 77 columns of earlier slices stay untouched.
  - `res_company.l10n_it_edi_doi_fiscal_position_id` -> `account.fiscal.position`
  - `res_company.l10n_it_edi_doi_tax_id` -> `account.tax`
  - `account_tax.tax_scope` -> `account.tax`
  - `account_tax.l10n_de_datev_code` -> `account.tax`
  - `account_tax.l10n_ee_kmd_inf_code` -> `account.tax`
  - `account_tax.l10n_es_applicability` -> `account.tax`
  - `account_tax.l10n_es_bien_inversion` -> `account.tax`
  - `account_tax.l10n_es_exempt_reason` -> `account.tax`
  - `account_tax.l10n_es_regime_code` -> `account.tax`
  - `account_tax.l10n_es_type` -> `account.tax`
  - `account_tax.l10n_es_edi_facturae_tax_type` -> `account.tax`
  - `account_tax.l10n_gr_edi_default_tax_exemption_category` -> `account.tax`
  - `account_tax.l10n_hr_tax_category_id` -> `account.tax`
  - `account_tax.l10n_hu_tax_type` -> `account.tax`
  - `account_tax.l10n_it_exempt_reason` -> `account.tax`
  - `account_tax.l10n_it_pension_fund_type` -> `account.tax`
  - `account_tax.l10n_it_withholding_reason` -> `account.tax`
  - `account_tax.l10n_it_withholding_type` -> `account.tax`
  - `account_tax.l10n_lt_tax_code` -> `account.tax`
  - `account_tax.l10n_no_standard_code` -> `account.tax`
- Already stored by an existing model (16 report rows): `account_journal.invoice_reference_model` (selection values added by 7 addons), `account_edi_proxy_client_user.proxy_type` (4),
  `certificate_certificate.scope` (4) and `account_peppol_response.response_code` (1). The selections are open (no CHECK), so no change is needed.
- Not in the live capture (8 report rows): `res_partner.invoice_edi_format`, a computed, non-stored selection that only gains values; the stored backing column `invoice_edi_format_store` (`account` sidecar) already exists.
- `l10n_ro_edi_document.invoice_id` is declared twice (`l10n_ro_edi` required, `l10n_ro_edi_stock` optional without a comodel); the column points at `account_move`.
- Cross-table keys not ported: `account_move` unique key `(l10n_pl_edi_number, company_id, move_type)` (`l10n_pl_edi`) and the partial unique keys and exclusion constraint on `account_edi_proxy_client_user`
  (`l10n_it_edi`, `l10n_gr_edi_e_invoo`, `l10n_fr_pdp`), because the columns sit in a sidecar and in the owner table.
- `l10n_it_document_type.code` uniqueness is a Python `@api.constrains`, not a SQL constraint: not ported.

## Credentials (ADR 0009)

12 credential columns hold only `enc:v1:` ciphertext, with CHECKs in `t<NN>_<addon>__z_secret_ciphertext` migrations (7 addons):

- `CompanyL10nGrEdi.l10n_gr_edi_aade_key`
- `CompanyL10nGrEdiEInvooBridge.l10n_gr_edi_methodoos_api_token`
- `CompanyL10nHrEdi.l10n_hr_mer_password`
- `CompanyL10nHuEdi.l10n_hu_edi_password`
- `CompanyL10nHuEdi.l10n_hu_edi_signature_key`
- `CompanyL10nHuEdi.l10n_hu_edi_replacement_key`
- `CompanyL10nPlEdi.l10n_pl_edi_access_token`
- `CompanyL10nPlEdi.l10n_pl_edi_refresh_token`
- `CompanyL10nRoEdi.l10n_ro_edi_access_token`
- `CompanyL10nRoEdi.l10n_ro_edi_client_secret`
- `CompanyL10nRoEdi.l10n_ro_edi_refresh_token`
- `CompanyL10nRsEdi.l10n_rs_edi_api_key`

Kept plain: `l10n_hu_edi_username`, `l10n_gr_edi_aade_id`, `l10n_pl_edi_session_id`, `pdp_authentication_uuid` (an identifier sent to the IAP lookup, decision 7) and the
document fields `key_signature`, `key_certificate` and `key_download` of `l10n_ro_edi_document` (ANAF document references, not credentials).

## Indexes and constraints

- 81 new CHECKs: 62 closed selections, 4 jsonb object checks on translated columns, 3 copied from Odoo SQL constraints
  (`threshold > 0`, `l10n_it_codice_fiscale` and `l10n_it_pa_index` length) and 12 ciphertext CHECKs.
- 7 unique keys: `l10n_cz_tax_office (workplace_code)`, `l10n_es_edi_verifactu_issuer (company_id, obligado_partner_id)`, `l10n_fr_pdp_late_payment_penalty_rate (period_start)`,
  `l10n_it_edi_doi_declaration_of_intent (protocol_number_part1, protocol_number_part2)`, `l10n_pl_bank_account_verification (verification_date, partner_bank_account_number, partner_vat)`,
  `l10n_pl_l10n_pl_tax_office (code)` and `l10n_ro_cpv_code (code)`.
- 1 composite index: `l10n_es_edi_sii_document (move_id, created_at DESC, id DESC)` (Odoo `_latest_doc_idx`).
- 1 trigram index (Q4): `AccountMoveL10nHuEdi.l10n_hu_edi_transaction_code` (migration `t10_l10n_hu_edi__trigram_indexes`).
- Not ported: the `@api.constrains` rules of the family (VAT and tax number formats, journal and purchase journal checks, OCR length, process types).
