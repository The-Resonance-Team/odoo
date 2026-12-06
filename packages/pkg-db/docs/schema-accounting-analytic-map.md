# Accounting and analytic storage map (slice S4)

> Later changes to this slice are explained in [storage map status](README.md#storage-map-status).

Slice S4 of the port stack: the `analytic`, `account` and 9 other accounting addons that own tables or
extension columns. It stores data only. It does not post entries, reconcile, compute taxes or send
e-invoices. A mapped field does not establish import support or Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the Python
  AST: `addons/analytic`, `addons/account`, `account_edi`, `account_edi_proxy_client`, `account_payment`,
  `account_test`, `account_check_printing`, `account_debit_note`, `account_edi_ubl_cii`,
  `snailmail_account`, `product_email_template`.
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`. Column set, nullability and storage
  type of every ported column come from it. A column that an S4 addon declares but the capture lacks is
  not included in the S4 map; see the S4 entry in [the compatibility ledger](../../../docs/diff/schema-port-stack-s01-s10.md).
- Scope: S4 slice. The current addon/tier contract is in [`prisma/addons.json`](../prisma/addons.json) and is checked by [`addon-tiers.test.ts`](../tests/addon-tiers.test.ts).
- Not verified: no reference database was built for this slice, so constraint and index names are not
  compared with a real Odoo catalog.

## Ported (52 tables, 24 sidecars)

Column counts include `id` and the audit pair for tables with an `id`, and exclude the key column for sidecars.

| Odoo model or table | Rewrite model | Addon (tier) | Kind |
| --- | --- | --- | --- |
| `account.analytic.account` | `AccountAnalyticAccount` | analytic (5) | Table with an `id`, 10 columns |
| `account.analytic.applicability` | `AccountAnalyticApplicability` | analytic (5) | Table with an `id`, 7 columns |
| `account.analytic.distribution.model` | `AccountAnalyticDistributionModel` | analytic (5) | Table with an `id`, 8 columns |
| `account.analytic.line` | `AccountAnalyticLine` | analytic (5) | Table with an `id`, 14 columns |
| `account.analytic.plan` | `AccountAnalyticPlan` | analytic (5) | Table with an `id`, 11 columns |
| `account.account` | `AccountAccount` | account (8) | Table with an `id`, 16 columns |
| `account.account.tag` | `AccountAccountTag` | account (8) | Table with an `id`, 8 columns |
| `account.bank.statement` | `AccountBankStatement` | account (8) | Table with an `id`, 15 columns |
| `account.bank.statement.line` | `AccountBankStatementLine` | account (8) | Table with an `id`, 21 columns |
| `account.cash.rounding` | `AccountCashRounding` | account (8) | Table with an `id`, 12 columns |
| `account.full.reconcile` | `AccountFullReconcile` | account (8) | Table with an `id`, 3 columns |
| `account.incoterms` | `AccountIncoterms` | account (8) | Table with an `id`, 6 columns |
| `account.journal` | `AccountJournal` | account (8) | Table with an `id`, 30 columns |
| `account.journal.group` | `AccountJournalGroup` | account (8) | Table with an `id`, 5 columns |
| `account.lock_exception` | `AccountLockException` | account (8) | Table with an `id`, 11 columns |
| `account.move` | `AccountMove` | account (8) | Table with an `id`, 66 columns |
| `account.move.line` | `AccountMoveLine` | account (8) | Table with an `id`, 52 columns |
| `account.partial.reconcile` | `AccountPartialReconcile` | account (8) | Table with an `id`, 15 columns |
| `account.payment` | `AccountPayment` | account (8) | Table with an `id`, 29 columns |
| `account.payment.method` | `AccountPaymentMethod` | account (8) | Table with an `id`, 6 columns |
| `account.payment.method.line` | `AccountPaymentMethodLine` | account (8) | Table with an `id`, 8 columns |
| `account.payment.term` | `AccountPaymentTerm` | account (8) | Table with an `id`, 13 columns |
| `account.payment.term.line` | `AccountPaymentTermLine` | account (8) | Table with an `id`, 9 columns |
| `account.reconcile.model` | `AccountReconcileModel` | account (8) | Table with an `id`, 20 columns |
| `account.reconcile.model.line` | `AccountReconcileModelLine` | account (8) | Table with an `id`, 13 columns |
| `account.report` | `AccountReport` | account (8) | Table with an `id`, 38 columns |
| `account.report.column` | `AccountReportColumn` | account (8) | Table with an `id`, 11 columns |
| `account.report.expression` | `AccountReportExpression` | account (8) | Table with an `id`, 14 columns |
| `account.report.external.value` | `AccountReportExternalValue` | account (8) | Table with an `id`, 11 columns |
| `account.report.line` | `AccountReportLine` | account (8) | Table with an `id`, 16 columns |
| `account_account_account_tag` | `AccountAccountTagLink` | account (8) | Relation table, 2 columns |
| `account_account_res_company_rel` | `AccountAccountCompany` | account (8) | Relation table, 2 columns |
| `account_account_tag_account_move_line_rel` | `AccountMoveLineTag` | account (8) | Relation table, 2 columns |
| `account_account_tag_product_template_rel` | `ProductTemplateAccountTag` | account (8) | Relation table, 2 columns |
| `account_bank_statement_ir_attachment_rel` | `AccountBankStatementAttachment` | account (8) | Relation table, 2 columns |
| `account_cash_rounding_account_payment_method_line_rel` | `AccountCashRoundingPaymentMethodLine` | account (8) | Relation table, 2 columns |
| `account_cash_rounding_res_currency_rel` | `AccountCashRoundingCurrency` | account (8) | Relation table, 2 columns |
| `account_cash_rounding_res_partner_category_rel` | `AccountCashRoundingPartnerCategory` | account (8) | Relation table, 2 columns |
| `account_journal_account_reconcile_model_rel` | `AccountJournalReconcileModel` | account (8) | Relation table, 2 columns |
| `account_move__account_payment` | `AccountMovePaymentLink` | account (8) | Relation table, 2 columns |
| `account_payment_account_bank_statement_line_rel` | `AccountPaymentStatementLine` | account (8) | Relation table, 2 columns |
| `account_reconcile_model_res_partner_rel` | `AccountReconcileModelPartner` | account (8) | Relation table, 2 columns |
| `account_report_section_rel` | `AccountReportSection` | account (8) | Relation table, 2 columns |
| `adjusting_entries__account_move` | `AccountMoveAdjustingEntry` | account (8) | Relation table, 2 columns |
| `res_country_group_res_country_state_rel` | `CountryGroupRegion` | account (8) | Relation table, 2 columns |
| `account_analytic_applicability` | `AccountAnalyticApplicabilityAccount` | account (8) | Sidecar, 2 columns |
| `account_analytic_distribution_model` | `AccountAnalyticDistributionModelAccount` | account (8) | Sidecar, 3 columns |
| `account_analytic_line` | `AccountAnalyticLineAccount` | account (8) | Sidecar, 6 columns |
| `digest_digest` | `DigestDigestAccount` | account (8) | Sidecar, 1 columns |
| `ir_act_report_xml` | `ActionReportAccount` | account (8) | Sidecar, 1 columns |
| `product_category` | `ProductCategoryAccount` | account (8) | Sidecar, 7 columns |
| `product_template` | `ProductTemplateAccount` | account (8) | Sidecar, 2 columns |
| `res_company` | `CompanyAccount` | account (8) | Sidecar, 57 columns |
| `res_partner` | `PartnerAccount` | account (8) | Sidecar, 17 columns |
| `res_partner_bank` | `PartnerBankAccountAccount` | account (8) | Sidecar, 1 columns |
| `account_journal` | `AccountJournalAccountCheckPrinting` | account_check_printing (9) | Sidecar, 3 columns |
| `account_payment` | `AccountPaymentAccountCheckPrinting` | account_check_printing (9) | Sidecar, 2 columns |
| `res_company` | `CompanyAccountCheckPrinting` | account_check_printing (9) | Sidecar, 6 columns |
| `account_journal` | `AccountJournalAccountDebitNote` | account_debit_note (9) | Sidecar, 1 columns |
| `account_move` | `AccountMoveAccountDebitNote` | account_debit_note (9) | Sidecar, 1 columns |
| `account.edi.document` | `AccountEdiDocument` | account_edi (9) | Table with an `id`, 9 columns |
| `account.edi.format` | `AccountEdiFormat` | account_edi (9) | Table with an `id`, 5 columns |
| `account_edi_format_account_journal_rel` | `AccountEdiFormatJournal` | account_edi (9) | Relation table, 2 columns |
| `account_move` | `AccountMoveAccountEdi` | account_edi (9) | Sidecar, 1 columns |
| `account_edi_proxy_client.user` | `AccountEdiProxyClientUser` | account_edi_proxy_client (9) | Table with an `id`, 13 columns |
| `account_move` | `AccountMoveAccountEdiUblCii` | account_edi_ubl_cii (9) | Sidecar, 1 columns |
| `res_partner` | `PartnerAccountEdiUblCii` | account_edi_ubl_cii (9) | Sidecar, 2 columns |
| `uom_uom` | `UnitOfMeasureAccountEdiUblCii` | account_edi_ubl_cii (9) | Sidecar, 1 columns |
| `account_invoice_transaction_rel` | `AccountInvoiceTransaction` | account_payment (9) | Relation table, 2 columns |
| `payment_provider_product_pricelist_rel` | `PaymentProviderPricelist` | account_payment (9) | Relation table, 2 columns |
| `account_payment` | `AccountPaymentAccountPayment` | account_payment (9) | Sidecar, 3 columns |
| `account_payment_method_line` | `AccountPaymentMethodLineAccountPayment` | account_payment (9) | Sidecar, 1 columns |
| `payment_transaction` | `PaymentTransactionAccountPayment` | account_payment (9) | Sidecar, 1 columns |
| `accounting.assert.test` | `AccountingAssertTest` | account_test (9) | Table with an `id`, 8 columns |
| `product_template` | `ProductTemplateProductEmailTemplate` | product_email_template (9) | Sidecar, 1 columns |
| `res_partner` | `PartnerSnailmailAccount` | snailmail_account (9) | Sidecar, 1 columns |

## Historical slice omissions and current gaps

### S4 tax deferrals, later stored by tier 15

The S4 slice omitted these tables while tax storage was deferred. The entries below record that historical scope, not current absence. `t15_website_event_booth_sale_exhibitor__account_tax` later added the listed owner and dependent-join tables; `t15_website_event_booth_sale_exhibitor__account_tax_columns` added the tax references listed after the table. See the [current tax map](schema-tax-map.md) and [tax ledger](../../../docs/diff/tax.md).

| Historical S4 omission | Current schema status |
| --- | --- |
| Tax owner models: `account_tax`, `account_tax_group`, `account_fiscal_position`, `account_fiscal_position_account`, `account_tax_repartition_line` | Stored by `t15_website_event_booth_sale_exhibitor__account_tax`. |
| Tax configuration joins: `account_account_tag_account_tax_repartition_line_rel`, `account_account_tax_default_rel`, `account_fiscal_position_account_tax_rel`, `account_fiscal_position_res_country_state_rel`, `account_tax_alternatives`, `account_tax_filiation_rel` | Stored by `t15_website_event_booth_sale_exhibitor__account_tax`. |
| Tax-dependent joins: `account_move_line_account_tax_rel`, `account_reconcile_model_line_account_tax_rel`, `product_taxes_rel`, `product_supplier_taxes_rel` | Stored by `t15_website_event_booth_sale_exhibitor__account_tax`. |

S4 also omitted `account_move.fiscal_position_id`, `account_move_line.tax_line_id`, `group_tax_id`, `tax_repartition_line_id` and `tax_group_id`; `t15_website_event_booth_sale_exhibitor__account_tax_columns` now stores these references. The source fields `res_company.account_sale_tax_id` and `account_purchase_tax_id` were absent from the reference capture; they are now stored by `t15_website_event_booth_sale_exhibitor__account_tax_company_defaults` on `CompanyAccount`. The remaining fields `domestic_fiscal_position_id`, `account_purchase_receipt_fiscal_position_id` and `res_partner.property_account_position_id` remain outside these migrations.

### Tier-10 deferrals resolved after S4

S4 deferred `account_peppol` and `account_payment_interco` because unpadded tier names sorted before their dependencies. S11 added zero-padded tier names, and S14 now stores these addons through `t10_account_peppol__peppol` and `t10_account_payment_interco__company_sidecar`. See the [S14 map](schema-purchase-mrp-stock-accounting-map.md).

### Other columns not ported or stored under another name

- `res_company` (15), `res_partner` (2), `res_partner_bank` (1): declared by `account` but absent from the live capture. Of the 15, the eight chart-template default account/tax columns (`account_sale_tax_id`, `account_purchase_tax_id`, `income_account_id`, `expense_account_id`, `receivable_account_id`, `payable_account_id`, `account_stock_valuation_id`, `account_stock_journal_id`) are now stored on `CompanyAccount` by `t08_account__company_default_accounts` and `t15_website_event_booth_sale_exhibitor__account_tax_company_defaults`; the unenumerated remainder of the 15 is not claimed stored.
- `account_journal.alias_name`: not a stored column.
- `res_partner_bank.allow_out_payment`: already stored as `PartnerBankAccount.allow_outgoing_payment`.
- `account_report.filter_hide_0_lines` is stored under its Odoo name (S11 restored it; S4 had stored `filter_hide0_lines` because the naming guard required it).
- The seven trigram indexes were added by Q4. The `regexp_replace` expression index on `account_move` remains unported because Prisma cannot declare an expression index; see the [Q4 ledger entry](../../../docs/diff/schema-port-stack-s11-s24.md).
- Company-dependent selections (`account_report.active_selection`, `account_analytic_plan.default_applicability`,
  `product_category.property_valuation`, `res_partner.trust`) are stored as `jsonb` keyed by company id, so they carry no value CHECK.

## Constraints

- 78 new CHECKs: 49 closed selections, 22 `jsonb` object checks on translated columns, 7 copied from `models.Constraint` on `account_move`, `account_move_line`, `account_payment` and `account_report_expression`.
- 12 unique keys (two are partial) and 19 explicit indexes copied from `models.Constraint`, `models.Index` and `models.UniqueIndex`.
- `@api.constrains` rules are not ported.
- Constraints that later slices' addons declare on S4 tables (`l10n_*`, `project_timesheet_holidays`) arrive with that slice.

> Q4 update: trigram indexes named in this map are now ported (`t00_base__pg_trgm` and `*__trigram_indexes`); see [the Q4 port-stack entry](../../../docs/diff/schema-port-stack-s11-s24.md).
