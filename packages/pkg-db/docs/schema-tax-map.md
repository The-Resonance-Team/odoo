# Tax schema coverage

Storage for the tables earlier slices left unported because they reference
`account.tax` or `account.fiscal.position`. This is not tax computation, import,
or localization-column coverage. Localization columns that Odoo adds to these
tables stay unported (ADR 0006). Owner stored fields and the join tables are
in migration `t15_account__tax`.

| Odoo table | Target | Notes |
| --- | --- | --- |
| `account_tax_group` | `AccountTaxGroup` | Translated `name` and `preceding_subtotal` are `jsonb`. |
| `account_tax` | `AccountTax` | Owner-addon stored fields. Closed selections have CHECKs. |
| `account_tax_repartition_line` | `AccountTaxRepartitionLine` | `factor` is computed and not stored. |
| `account_fiscal_position` | `AccountFiscalPosition` | Python zip and foreign-VAT constraints are not ported. |
| `account_fiscal_position_account` | `AccountFiscalPositionAccount` | Unique `(position_id, account_src_id, account_dest_id)`. |
| Join tables | explicit Prisma models with `@@map` | Odoo column names kept. |
| `l10n_ar_partner_tax` | `L10nArPartnerTax` | Date overlap is a Python constraint, not a CHECK. |
| `l10n_gr_edi_preferred_classification` | `L10nGrEdiPreferredClassification` | Selections stay open. |
| `account_payment_withholding_line` | `AccountPaymentWithholdingLine` | Stored fields of the abstract line plus `payment_id`. |
