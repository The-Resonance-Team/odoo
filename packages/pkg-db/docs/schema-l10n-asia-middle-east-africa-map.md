# Asia, Middle East and Africa localization storage map (slice S24)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S24 is the eleventh and last family of the stack part 2. It ports the deferred tier 10 to 13 schema of 45 Asia, Middle East and Africa localization addons that slice S10 deferred:
`l10n_anz_ubl_pint`, `l10n_eg`, `l10n_gcc_pos`, `l10n_hk`, `l10n_id_efaktur_coretax`, `l10n_id_pos`, `l10n_in`, `l10n_jo_edi`, `l10n_jp_ubl_pint`, `l10n_ke_edi_tremol`, `l10n_kh`, `l10n_lk`, `l10n_mm`, `l10n_my`, `l10n_my_ubl_pint`, `l10n_ph`, `l10n_pk`, `l10n_sa`, `l10n_th` and `l10n_tw_edi_ecpay` (tier 10), `l10n_ae_ubl_pint`, `l10n_eg_edi_eta`, `l10n_in_edi`, `l10n_in_ewaybill`, `l10n_in_hr_holidays`, `l10n_in_pos`, `l10n_in_sale`, `l10n_jo_edi_pos`, `l10n_kr_sale`, `l10n_my_edi`, `l10n_ph_invoice`, `l10n_sa_edi`, `l10n_sa_pos`, `l10n_sg`, `l10n_tw_edi_ecpay_pos` and `l10n_tw_edi_ecpay_sale` (11), `l10n_eg_edi_pos`, `l10n_in_ewaybill_irn`, `l10n_in_ewaybill_stock`, `l10n_my_edi_pos`, `l10n_ph_sale` and `l10n_sg_ubl_pint` (12), `l10n_pk_edi`, `l10n_pk_edi_pos` and `l10n_tw_edi_ecpay_website_sale` (13).
The slice stores data only. It does not build a chart of accounts, call the GST, ETA, ZATCA, MyInvois, FBR, JoFotara, ECPay or other authority APIs, issue or cancel a fiscal document, or compute a tax, and a mapped field does not establish import support or Odoo behavior parity.
Charts of accounts and taxes are deployment data, not tables.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006), so core
tables gain no `l10n_*` column; new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 45 addons of family s24 in `families.json` (local workflow notes, not committed) (32 deferred tables, 418 report rows).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the reference profile.

## New tables (27)

21 tables with an `id` and 6 relation tables.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `l10n_id_efaktur_coretax_document` | `L10nIdEfakturCoretaxDocument` | l10n_id_efaktur_coretax (10) | 7 |
| `l10n_id_efaktur_coretax_product_code` | `L10nIdEfakturCoretaxProductCode` | l10n_id_efaktur_coretax (10) | 5 |
| `l10n_id_efaktur_coretax_uom_code` | `L10nIdEfakturCoretaxUomCode` | l10n_id_efaktur_coretax (10) | 5 |
| `l10n_id_qris_transaction_pos_order_rel` | `L10nIdQrisTransactionPosOrder` | l10n_id_pos (10) | 2 |
| `l10n_in_pan_entity` | `L10nInPanEntity` | l10n_in (10) | 8 |
| `l10n_in_port_code` | `L10nInPortCode` | l10n_in (10) | 6 |
| `l10n_th_tax_invoice` | `L10nThTaxInvoice` | l10n_th (10) | 17 |
| `account_move_l10n_ae_transaction_type_rel` | `AccountMoveL10nAeTransactionType` | l10n_ae_ubl_pint (11) | 2 |
| `l10n_ae_transaction_type` | `L10nAeTransactionType` | l10n_ae_ubl_pint (11) | 5 |
| `l10n_eg_edi_activity_type` | `L10nEgEdiActivityType` | l10n_eg_edi_eta (11) | 5 |
| `l10n_eg_edi_eta_submission` | `L10nEgEdiEtaSubmission` | l10n_eg_edi_eta (11) | 10 |
| `l10n_eg_edi_thumb_drive` | `L10nEgEdiThumbDrive` | l10n_eg_edi_eta (11) | 7 |
| `l10n_eg_edi_uom_code` | `L10nEgEdiUomCode` | l10n_eg_edi_eta (11) | 5 |
| `l10n_in_ewaybill` | `L10nInEwaybill` | l10n_in_ewaybill (11) | 25 |
| `l10n_in_ewaybill_type` | `L10nInEwaybillType` | l10n_in_ewaybill (11) | 9 |
| `l10n_in_hr_leave_optional_holiday` | `L10nInHrLeaveOptionalHoliday` | l10n_in_hr_holidays (11) | 6 |
| `ir_attachment_pos_payment_method_rel` | `IrAttachmentPosPaymentMethod` | l10n_in_pos (11) | 2 |
| `l10n_my_edi_industry_classification` | `L10nMyEdiIndustryClassification` | l10n_my_edi (11) | 5 |
| `myinvois_document` | `MyinvoisDocument` | l10n_my_edi (11) | 22 |
| `myinvois_document_invoice_rel` | `MyinvoisDocumentInvoice` | l10n_my_edi (11) | 2 |
| `account_move_l10n_sa_edi_transaction_type_rel` | `AccountMoveL10nSaEdiTransactionType` | l10n_sa_edi (11) | 2 |
| `l10n_sa_edi_document` | `L10nSaEdiDocument` | l10n_sa_edi (11) | 11 |
| `l10n_sa_edi_log` | `L10nSaEdiLog` | l10n_sa_edi (11) | 8 |
| `l10n_sa_edi_transaction_type` | `L10nSaEdiTransactionType` | l10n_sa_edi (11) | 5 |
| `myinvois_document_pos_order_rel` | `MyinvoisDocumentPosOrder` | l10n_my_edi_pos (12) | 2 |
| `l10n_pk_edi_sro` | `L10nPkEdiSro` | l10n_pk_edi (13) | 5 |
| `l10n_pk_edi_sro_item` | `L10nPkEdiSroItem` | l10n_pk_edi (13) | 5 |

## Sidecars (90, 266 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `pos_config` | `PosConfigL10nGccPos` | l10n_gcc_pos (10) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nHk` | l10n_hk (10) | 1 |
| `account_move` | `AccountMoveL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 8 |
| `product_template` | `ProductTemplateL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 1 |
| `res_partner` | `PartnerL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 3 |
| `uom_uom` | `UnitOfMeasureL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 1 |
| `account_account` | `AccountAccountL10nIn` | l10n_in (10) | 2 |
| `account_journal` | `AccountJournalL10nIn` | l10n_in (10) | 1 |
| `account_move` | `AccountMoveL10nIn` | l10n_in (10) | 8 |
| `account_move_line` | `AccountMoveLineL10nIn` | l10n_in (10) | 2 |
| `product_template` | `ProductTemplateL10nIn` | l10n_in (10) | 1 |
| `res_company` | `CompanyL10nIn` | l10n_in (10) | 11 |
| `res_country_state` | `CountryRegionL10nIn` | l10n_in (10) | 1 |
| `res_partner` | `PartnerL10nIn` | l10n_in (10) | 5 |
| `uom_uom` | `UnitOfMeasureL10nIn` | l10n_in (10) | 1 |
| `account_move` | `AccountMoveL10nJoEdi` | l10n_jo_edi (10) | 5 |
| `res_company` | `CompanyL10nJoEdi` | l10n_jo_edi (10) | 5 |
| `account_move` | `AccountMoveL10nKeEdiTremol` | l10n_ke_edi_tremol (10) | 4 |
| `res_company` | `CompanyL10nKeEdiTremol` | l10n_ke_edi_tremol (10) | 1 |
| `res_partner` | `PartnerL10nKeEdiTremol` | l10n_ke_edi_tremol (10) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nKh` | l10n_kh (10) | 2 |
| `res_partner` | `PartnerL10nLk` | l10n_lk (10) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nMm` | l10n_mm (10) | 4 |
| `product_template` | `ProductTemplateL10nMy` | l10n_my (10) | 1 |
| `res_partner` | `PartnerL10nMyUblPint` | l10n_my_ubl_pint (10) | 2 |
| `res_company` | `CompanyL10nPh` | l10n_ph (10) | 2 |
| `res_partner` | `PartnerL10nPh` | l10n_ph (10) | 2 |
| `account_move` | `AccountMoveL10nSa` | l10n_sa (10) | 1 |
| `account_payment` | `AccountPaymentL10nTh` | l10n_th (10) | 1 |
| `res_company` | `CompanyL10nTh` | l10n_th (10) | 1 |
| `res_partner` | `PartnerL10nTh` | l10n_th (10) | 2 |
| `res_partner_bank` | `PartnerBankAccountL10nTh` | l10n_th (10) | 1 |
| `account_move` | `AccountMoveL10nTwEdiEcpay` | l10n_tw_edi_ecpay (10) | 17 |
| `account_move_line` | `AccountMoveLineL10nTwEdiEcpay` | l10n_tw_edi_ecpay (10) | 1 |
| `res_company` | `CompanyL10nTwEdiEcpay` | l10n_tw_edi_ecpay (10) | 4 |
| `account_move` | `AccountMoveL10nAeUblPint` | l10n_ae_ubl_pint (11) | 5 |
| `account_move_line` | `AccountMoveLineL10nAeUblPint` | l10n_ae_ubl_pint (11) | 4 |
| `account_payment_term` | `AccountPaymentTermL10nAeUblPint` | l10n_ae_ubl_pint (11) | 1 |
| `product_template` | `ProductTemplateL10nAeUblPint` | l10n_ae_ubl_pint (11) | 4 |
| `res_partner` | `PartnerL10nAeUblPint` | l10n_ae_ubl_pint (11) | 4 |
| `account_journal` | `AccountJournalL10nEgEdiEta` | l10n_eg_edi_eta (11) | 3 |
| `account_move` | `AccountMoveL10nEgEdiEta` | l10n_eg_edi_eta (11) | 4 |
| `product_product` | `ProductVariantL10nEgEdiEta` | l10n_eg_edi_eta (11) | 1 |
| `res_company` | `CompanyL10nEgEdiEta` | l10n_eg_edi_eta (11) | 3 |
| `res_partner` | `PartnerL10nEgEdiEta` | l10n_eg_edi_eta (11) | 1 |
| `uom_uom` | `UnitOfMeasureL10nEgEdiEta` | l10n_eg_edi_eta (11) | 1 |
| `account_move` | `AccountMoveL10nInEdi` | l10n_in_edi (11) | 4 |
| `res_company` | `CompanyL10nInEdi` | l10n_in_edi (11) | 5 |
| `res_company` | `CompanyL10nInEwaybill` | l10n_in_ewaybill (11) | 4 |
| `hr_leave` | `HrLeaveL10nInHrHolidays` | l10n_in_hr_holidays (11) | 1 |
| `hr_work_entry_type` | `HrWorkEntryTypeL10nInHrHolidays` | l10n_in_hr_holidays (11) | 3 |
| `pos_order_line` | `PosOrderLineL10nInPos` | l10n_in_pos (11) | 1 |
| `pos_payment_method` | `PosPaymentMethodL10nInPos` | l10n_in_pos (11) | 1 |
| `sale_order` | `SaleOrderL10nInSale` | l10n_in_sale (11) | 1 |
| `pos_order` | `PosOrderL10nJoEdiPos` | l10n_jo_edi_pos (11) | 6 |
| `pos_payment_method` | `PosPaymentMethodL10nJoEdiPos` | l10n_jo_edi_pos (11) | 1 |
| `res_company` | `CompanyL10nJoEdiPos` | l10n_jo_edi_pos (11) | 2 |
| `sale_order` | `SaleOrderL10nKrSale` | l10n_kr_sale (11) | 1 |
| `account_move` | `AccountMoveL10nMyEdi` | l10n_my_edi (11) | 3 |
| `account_move_line` | `AccountMoveLineL10nMyEdi` | l10n_my_edi (11) | 1 |
| `product_template` | `ProductTemplateL10nMyEdi` | l10n_my_edi (11) | 1 |
| `res_company` | `CompanyL10nMyEdi` | l10n_my_edi (11) | 3 |
| `res_partner` | `PartnerL10nMyEdi` | l10n_my_edi (11) | 5 |
| `account_journal` | `AccountJournalL10nSaEdi` | l10n_sa_edi (11) | 8 |
| `res_company` | `CompanyL10nSaEdi` | l10n_sa_edi (11) | 3 |
| `res_partner` | `PartnerL10nSaEdi` | l10n_sa_edi (11) | 2 |
| `pos_order` | `PosOrderL10nSaPos` | l10n_sa_pos (11) | 1 |
| `account_move` | `AccountMoveL10nSg` | l10n_sg (11) | 2 |
| `res_partner_bank` | `PartnerBankAccountL10nSg` | l10n_sg (11) | 1 |
| `pos_order` | `PosOrderL10nTwEdiEcpayPos` | l10n_tw_edi_ecpay_pos (11) | 16 |
| `sale_order` | `SaleOrderL10nTwEdiEcpaySale` | l10n_tw_edi_ecpay_sale (11) | 5 |
| `pos_config` | `PosConfigL10nEgEdiPos` | l10n_eg_edi_pos (12) | 8 |
| `pos_order` | `PosOrderL10nEgEdiPos` | l10n_eg_edi_pos (12) | 5 |
| `pos_payment_method` | `PosPaymentMethodL10nEgEdiPos` | l10n_eg_edi_pos (12) | 1 |
| `l10n_in_ewaybill` | `L10nInEwaybillL10nInEwaybillIrn` | l10n_in_ewaybill_irn (12) | 1 |
| `l10n_in_ewaybill` | `L10nInEwaybillL10nInEwaybillStock` | l10n_in_ewaybill_stock (12) | 2 |
| `stock_move` | `StockMoveL10nInEwaybillStock` | l10n_in_ewaybill_stock (12) | 1 |
| `myinvois_document` | `MyinvoisDocumentL10nMyEdiPos` | l10n_my_edi_pos (12) | 2 |
| `pos_order` | `PosOrderL10nMyEdiPos` | l10n_my_edi_pos (12) | 1 |
| `account_move` | `AccountMoveL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `account_move_line` | `AccountMoveLineL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `product_template` | `ProductTemplateL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `res_company` | `CompanyL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `res_partner` | `PartnerL10nPkEdi` | l10n_pk_edi (13) | 1 |
| `uom_uom` | `UnitOfMeasureL10nPkEdi` | l10n_pk_edi (13) | 1 |
| `pos_config` | `PosConfigL10nPkEdiPos` | l10n_pk_edi_pos (13) | 7 |
| `pos_order` | `PosOrderL10nPkEdiPos` | l10n_pk_edi_pos (13) | 4 |
| `pos_payment_method` | `PosPaymentMethodL10nPkEdiPos` | l10n_pk_edi_pos (13) | 1 |
| `product_template` | `ProductTemplateL10nPkEdiPos` | l10n_pk_edi_pos (13) | 1 |
| `res_partner` | `PartnerL10nTwEdiEcpayWebsiteSale` | l10n_tw_edi_ecpay_website_sale (13) | 1 |

## Sidecars (90, 266 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `pos_config` | `PosConfigL10nGccPos` | l10n_gcc_pos (10) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nHk` | l10n_hk (10) | 1 |
| `account_move` | `AccountMoveL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 8 |
| `product_template` | `ProductTemplateL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 1 |
| `res_partner` | `PartnerL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 3 |
| `uom_uom` | `UnitOfMeasureL10nIdEfakturCoretax` | l10n_id_efaktur_coretax (10) | 1 |
| `account_account` | `AccountAccountL10nIn` | l10n_in (10) | 2 |
| `account_journal` | `AccountJournalL10nIn` | l10n_in (10) | 1 |
| `account_move` | `AccountMoveL10nIn` | l10n_in (10) | 8 |
| `account_move_line` | `AccountMoveLineL10nIn` | l10n_in (10) | 2 |
| `product_template` | `ProductTemplateL10nIn` | l10n_in (10) | 1 |
| `res_company` | `CompanyL10nIn` | l10n_in (10) | 11 |
| `res_country_state` | `CountryRegionL10nIn` | l10n_in (10) | 1 |
| `res_partner` | `PartnerL10nIn` | l10n_in (10) | 5 |
| `uom_uom` | `UnitOfMeasureL10nIn` | l10n_in (10) | 1 |
| `account_move` | `AccountMoveL10nJoEdi` | l10n_jo_edi (10) | 5 |
| `res_company` | `CompanyL10nJoEdi` | l10n_jo_edi (10) | 5 |
| `account_move` | `AccountMoveL10nKeEdiTremol` | l10n_ke_edi_tremol (10) | 4 |
| `res_company` | `CompanyL10nKeEdiTremol` | l10n_ke_edi_tremol (10) | 1 |
| `res_partner` | `PartnerL10nKeEdiTremol` | l10n_ke_edi_tremol (10) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nKh` | l10n_kh (10) | 2 |
| `res_partner` | `PartnerL10nLk` | l10n_lk (10) | 1 |
| `res_partner_bank` | `PartnerBankAccountL10nMm` | l10n_mm (10) | 4 |
| `product_template` | `ProductTemplateL10nMy` | l10n_my (10) | 1 |
| `res_partner` | `PartnerL10nMyUblPint` | l10n_my_ubl_pint (10) | 2 |
| `res_company` | `CompanyL10nPh` | l10n_ph (10) | 2 |
| `res_partner` | `PartnerL10nPh` | l10n_ph (10) | 2 |
| `account_move` | `AccountMoveL10nSa` | l10n_sa (10) | 1 |
| `account_payment` | `AccountPaymentL10nTh` | l10n_th (10) | 1 |
| `res_company` | `CompanyL10nTh` | l10n_th (10) | 1 |
| `res_partner` | `PartnerL10nTh` | l10n_th (10) | 2 |
| `res_partner_bank` | `PartnerBankAccountL10nTh` | l10n_th (10) | 1 |
| `account_move` | `AccountMoveL10nTwEdiEcpay` | l10n_tw_edi_ecpay (10) | 17 |
| `account_move_line` | `AccountMoveLineL10nTwEdiEcpay` | l10n_tw_edi_ecpay (10) | 1 |
| `res_company` | `CompanyL10nTwEdiEcpay` | l10n_tw_edi_ecpay (10) | 4 |
| `account_move` | `AccountMoveL10nAeUblPint` | l10n_ae_ubl_pint (11) | 5 |
| `account_move_line` | `AccountMoveLineL10nAeUblPint` | l10n_ae_ubl_pint (11) | 4 |
| `account_payment_term` | `AccountPaymentTermL10nAeUblPint` | l10n_ae_ubl_pint (11) | 1 |
| `product_template` | `ProductTemplateL10nAeUblPint` | l10n_ae_ubl_pint (11) | 4 |
| `res_partner` | `PartnerL10nAeUblPint` | l10n_ae_ubl_pint (11) | 4 |
| `account_journal` | `AccountJournalL10nEgEdiEta` | l10n_eg_edi_eta (11) | 3 |
| `account_move` | `AccountMoveL10nEgEdiEta` | l10n_eg_edi_eta (11) | 4 |
| `product_product` | `ProductVariantL10nEgEdiEta` | l10n_eg_edi_eta (11) | 1 |
| `res_company` | `CompanyL10nEgEdiEta` | l10n_eg_edi_eta (11) | 3 |
| `res_partner` | `PartnerL10nEgEdiEta` | l10n_eg_edi_eta (11) | 1 |
| `uom_uom` | `UnitOfMeasureL10nEgEdiEta` | l10n_eg_edi_eta (11) | 1 |
| `account_move` | `AccountMoveL10nInEdi` | l10n_in_edi (11) | 4 |
| `res_company` | `CompanyL10nInEdi` | l10n_in_edi (11) | 5 |
| `res_company` | `CompanyL10nInEwaybill` | l10n_in_ewaybill (11) | 4 |
| `hr_leave` | `HrLeaveL10nInHrHolidays` | l10n_in_hr_holidays (11) | 1 |
| `hr_work_entry_type` | `HrWorkEntryTypeL10nInHrHolidays` | l10n_in_hr_holidays (11) | 3 |
| `pos_order_line` | `PosOrderLineL10nInPos` | l10n_in_pos (11) | 1 |
| `pos_payment_method` | `PosPaymentMethodL10nInPos` | l10n_in_pos (11) | 1 |
| `sale_order` | `SaleOrderL10nInSale` | l10n_in_sale (11) | 1 |
| `pos_order` | `PosOrderL10nJoEdiPos` | l10n_jo_edi_pos (11) | 6 |
| `pos_payment_method` | `PosPaymentMethodL10nJoEdiPos` | l10n_jo_edi_pos (11) | 1 |
| `res_company` | `CompanyL10nJoEdiPos` | l10n_jo_edi_pos (11) | 2 |
| `sale_order` | `SaleOrderL10nKrSale` | l10n_kr_sale (11) | 1 |
| `account_move` | `AccountMoveL10nMyEdi` | l10n_my_edi (11) | 3 |
| `account_move_line` | `AccountMoveLineL10nMyEdi` | l10n_my_edi (11) | 1 |
| `product_template` | `ProductTemplateL10nMyEdi` | l10n_my_edi (11) | 1 |
| `res_company` | `CompanyL10nMyEdi` | l10n_my_edi (11) | 3 |
| `res_partner` | `PartnerL10nMyEdi` | l10n_my_edi (11) | 5 |
| `account_journal` | `AccountJournalL10nSaEdi` | l10n_sa_edi (11) | 8 |
| `res_company` | `CompanyL10nSaEdi` | l10n_sa_edi (11) | 3 |
| `res_partner` | `PartnerL10nSaEdi` | l10n_sa_edi (11) | 2 |
| `pos_order` | `PosOrderL10nSaPos` | l10n_sa_pos (11) | 1 |
| `account_move` | `AccountMoveL10nSg` | l10n_sg (11) | 2 |
| `res_partner_bank` | `PartnerBankAccountL10nSg` | l10n_sg (11) | 1 |
| `pos_order` | `PosOrderL10nTwEdiEcpayPos` | l10n_tw_edi_ecpay_pos (11) | 16 |
| `sale_order` | `SaleOrderL10nTwEdiEcpaySale` | l10n_tw_edi_ecpay_sale (11) | 5 |
| `pos_config` | `PosConfigL10nEgEdiPos` | l10n_eg_edi_pos (12) | 8 |
| `pos_order` | `PosOrderL10nEgEdiPos` | l10n_eg_edi_pos (12) | 5 |
| `pos_payment_method` | `PosPaymentMethodL10nEgEdiPos` | l10n_eg_edi_pos (12) | 1 |
| `l10n_in_ewaybill` | `L10nInEwaybillL10nInEwaybillIrn` | l10n_in_ewaybill_irn (12) | 1 |
| `l10n_in_ewaybill` | `L10nInEwaybillL10nInEwaybillStock` | l10n_in_ewaybill_stock (12) | 2 |
| `stock_move` | `StockMoveL10nInEwaybillStock` | l10n_in_ewaybill_stock (12) | 1 |
| `myinvois_document` | `MyinvoisDocumentL10nMyEdiPos` | l10n_my_edi_pos (12) | 2 |
| `pos_order` | `PosOrderL10nMyEdiPos` | l10n_my_edi_pos (12) | 1 |
| `account_move` | `AccountMoveL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `account_move_line` | `AccountMoveLineL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `product_template` | `ProductTemplateL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `res_company` | `CompanyL10nPkEdi` | l10n_pk_edi (13) | 3 |
| `res_partner` | `PartnerL10nPkEdi` | l10n_pk_edi (13) | 1 |
| `uom_uom` | `UnitOfMeasureL10nPkEdi` | l10n_pk_edi (13) | 1 |
| `pos_config` | `PosConfigL10nPkEdiPos` | l10n_pk_edi_pos (13) | 7 |
| `pos_order` | `PosOrderL10nPkEdiPos` | l10n_pk_edi_pos (13) | 4 |
| `pos_payment_method` | `PosPaymentMethodL10nPkEdiPos` | l10n_pk_edi_pos (13) | 1 |
| `product_template` | `ProductTemplateL10nPkEdiPos` | l10n_pk_edi_pos (13) | 1 |
| `res_partner` | `PartnerL10nTwEdiEcpayWebsiteSale` | l10n_tw_edi_ecpay_website_sale (13) | 1 |

## Not ported

- Tax-blocked tables (Q6), relation tables with an end on a tax table: `account_tax_stock_move_rel` (`l10n_in_ewaybill_stock`), `account_move_line_l10n_ph_original_tax_rel` (`l10n_ph_invoice`) and `sale_order_line_l10n_ph_original_tax_rel` (`l10n_ph_sale`). No report row.
- Tax-dependent table (Q6, family note): `l10n_ph_discount_privilege` (`l10n_ph_invoice`; optional `fiscal_position_id` to `account_fiscal_position`; 7 report rows) and its relation table `l10n_ph_discount_privilege_product_category_rel`. **Update:** both tables are now ported without `fiscal_position_id`; see [the follow-up map](schema-l10n-ph-discount-privilege-map.md).
- Tax-linked columns (Q6, 17 entries, 17 report rows: duplicates are the same column declared by two addons): columns the addons add to `account_tax` and `l10n_in_ewaybill.fiscal_position_id` (`l10n_in_ewaybill_stock`). The 20 blocked tables and 77 columns of earlier slices stay untouched.
  - `l10n_in_ewaybill.fiscal_position_id` -> `account.fiscal.position`
  - `account_tax.ubl_cii_tax_category_code` -> `account.tax`
  - `account_tax.ubl_cii_tax_exemption_reason_code` -> `account.tax`
  - `account_tax.l10n_eg_eta_code` -> `account.tax`
  - `account_tax.l10n_in_is_lut` -> `account.tax`
  - `account_tax.l10n_in_reverse_charge` -> `account.tax`
  - `account_tax.l10n_in_tax_type` -> `account.tax`
  - `account_tax.l10n_my_tax_exemption_reason` -> `account.tax`
  - `account_tax.l10n_my_tax_type` -> `account.tax`
  - `account_tax.l10n_ph_atc` -> `account.tax`
  - `account_tax.l10n_pk_is_further_tax` -> `account.tax`
  - `account_tax.ubl_cii_tax_exemption_reason_code` -> `account.tax`
  - `account_tax.ubl_cii_tax_category_code` -> `account.tax`
  - `account_tax.l10n_th_income_tax_type` -> `account.tax`
  - `account_tax.l10n_th_income_tax_type_others` -> `account.tax`
  - `account_tax.l10n_tw_edi_special_tax_type` -> `account.tax`
  - `account_tax.l10n_tw_edi_tax_type` -> `account.tax`
- Not in the live capture (6 report rows): `res_partner.invoice_edi_format` (`l10n_ae_ubl_pint`, `l10n_anz_ubl_pint`, `l10n_jp_ubl_pint`, `l10n_my_ubl_pint`, `l10n_sg_ubl_pint`, `l10n_tw_edi_ecpay`).
- Already stored by an existing model (3 report rows): `account_move.reversed_entry_id` (`l10n_ae_ubl_pint`, `l10n_jo_edi`) and `account_edi_proxy_client_user.proxy_type` (`l10n_my_edi`, selection extension).
- Columns the drafter did not take from mixins and that are not report rows: `myinvois_document.sequence_number` and `sequence_prefix` (sequence mixin), `message_main_attachment_id` of `l10n_id_efaktur_coretax_document` and `access_token` of `l10n_in_ewaybill` (portal and mail mixins).
- Index on an owner table not ported: the partial unique index `_unique_identification_l10n_my_edi` of `l10n_my_edi` on `account_edi_proxy_client_user (edi_identification, proxy_type, edi_mode) WHERE active AND proxy_type = 'l10n_my_edi'`. All its columns belong to the owner table; no sidecar migration of the family creates it.
- The `@api.constrains` rules of the family (PAN name, PK SRO names, optional holiday dates, ewaybill, MyInvois move types) are not ported.

## Credentials (ADR 0009)

15 columns hold `enc:v1:` ciphertext (CHECK `<column>_ciphertext_check` in `<addon>__z_secret_ciphertext`, 9 migrations):
`l10n_eg_client_secret`, `l10n_eg_edi_thumb_drive.pin` and `access_token` (`l10n_eg_edi_eta`); `l10n_eg_edi_pos_access_token` and `l10n_eg_edi_pos_client_secret` (`l10n_eg_edi_pos`); `l10n_in_edi_password` and `l10n_in_edi_token` (`l10n_in_edi`); `l10n_in_ewaybill_password` (`l10n_in_ewaybill`); `l10n_jo_edi_secret_key` (`l10n_jo_edi`); `l10n_pk_edi_production_auth_token` (`l10n_pk_edi`); `l10n_pk_edi_pos_token` (`l10n_pk_edi_pos`); `l10n_sa_compliance_csid_json` and `l10n_sa_production_csid_json` (`l10n_sa_edi`); `l10n_tw_edi_ecpay_hashkey` and `l10n_tw_edi_ecpay_hashIV` (`l10n_tw_edi_ecpay`).
Plain on purpose: user names, client and identifier columns, token validity, `l10n_sa_private_key_id` (a foreign key to `certificate_key`, whose password is already ADR 0009).

## Indexes and constraints

- 73 new CHECKs: 65 closed selections, 6 jsonb object checks on translated columns and 2 copied from Odoo SQL constraints (`res_partner` Saudi building and plot number formats). Plus 15 ciphertext CHECKs.
- 6 unique keys: `l10n_ae_transaction_type (code)`, `l10n_eg_edi_thumb_drive (user_id, company_id)`, `l10n_in_pan_entity (name)`, `l10n_in_port_code (code)`, `l10n_sa_edi_document (res_model, res_id)` and `PosPaymentMethodL10nInPos (upi_identifier)` (sidecar of `pos_payment_method`).
- 1 partial index: `myinvois_document (is_debit_note) WHERE is_debit_note IS TRUE`.
- 1 trigram index (Q4): `myinvois_document.name` (migration `t11_l10n_my_edi__trigram_indexes`).
