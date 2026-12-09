# Tax schema coverage

Tax owner tables, dependent join tables, and selected localization sidecars are stored by `t15_website_event_booth_sale_exhibitor__account_tax` and `t15_website_event_booth_sale_exhibitor__account_tax_columns`. Date-versioned tax rates (ADR 0011) are stored by `t15_website_event_booth_sale_exhibitor__account_tax_rate_versions`; that storage is new behavior, not Odoo parity, and storage only (see the `account_tax_rate_version` row below). This map records the stored table set and selected constraints; it does not establish tax computation, import, default-data loading, or localization behavior. Further unsupported Prisma mappings are listed in [the README limits section](README.md#schema-that-is-not-ported-as-a-prisma-table).

The `account` tax models live in `prisma/models/account/tax.prisma` and `tax_sidecars.prisma`. Current tax behavior and parity status are in the [compatibility ledger](../../../docs/diff/tax.md).

| Odoo table | Target | Notes |
| --- | --- | --- |
| `account_tax_group` | `AccountTaxGroup` | Translated `name` and `preceding_subtotal` are `jsonb`. |
| `account_tax` | `AccountTax` | Owner-addon stored fields. Closed selections have CHECKs. |
| `account_tax_rate_version` | `AccountTaxRateVersion` | New behavior (ADR 0011): rate versions per tax carrying `amount_type` and `amount`, with inclusive `effective_from`/`effective_to` dates (NULL is unbounded). A generated `daterange` period and a temporal `UNIQUE (tax_id, period WITHOUT OVERLAPS)` constraint forbid overlapping versions of one tax. The migration backfills one all-time version per existing tax. The default version of a new tax is created by the localization loader service path (`resolve*Taxes` in `packages/addon-l10n-*`, in the same transaction), repaired on replay, and bypassed by a direct `accountTax.create` because there is no trigger. `account_tax.amount` remains the Odoo-compatible current column; the split service syncs it to the version effective today. Formula, accounts, repartition lines and tags remain shared on `account_tax`. Document-date selection, draft recomputation and posting behavior are not established by this storage. |
| `company_tax_option` (no Odoo table) | `CompanyTaxOption` | New behavior (ADR 0012): a company's enabled tax option policy, primary key `(company_id, option_id)` with a cascading company foreign key. `option_id` is a pkg-tax catalog id validated by the write service, not by the database. |
| `account_tax_repartition_line` | `AccountTaxRepartitionLine` | `factor` is computed and not stored. |
| `account_fiscal_position` | `AccountFiscalPosition` | Python zip and foreign-VAT constraints are not ported. |
| `account_fiscal_position_account` | `AccountFiscalPositionAccount` | Unique `(position_id, account_src_id, account_dest_id)`. |
| Join tables | Explicit Prisma models with `@@map` | Odoo column names are kept. |
| `l10n_ar_partner_tax` | `L10nArPartnerTax` | Date overlap is a Python constraint, not a CHECK. |
| `l10n_gr_edi_preferred_classification` | `L10nGrEdiPreferredClassification` | Selections stay open. |
| `account_payment_withholding_line` | `AccountPaymentWithholdingLine` | Stored fields of the abstract line plus `payment_id`. |
| `account_fiscal_position_pos_config_rel` | `PosConfigFiscalPosition` | Join table, Odoo column names. |
| `account_tax_purchase_order_line_rel` | `PurchaseOrderLineTax` | Join table, Odoo column names. |
| `account_tax_pos_order_line_rel` | `PosOrderLineTax` | Join table, Odoo column names. |
| `expense_tax` | `HrExpenseTax` | Join table, Odoo column names. |
| Addon columns on `account.tax` | `AccountTaxL10n*` sidecars | Tier 9 and lower addons add 11 columns: 6 from `l10n_us_account`, 2 from `l10n_account_withholding_tax`, 2 from `l10n_mx` and 1 from `l10n_ke`. None is a column of `account_tax` (ADR 0006). `account_payment_withholding_line.analytic_distribution` has a plain GIN index. |

Selected addon-owned tax columns are stored in sidecars; their current source is the model and migration history, not the earlier slice omission lists.

The 11 addon columns on `account.tax` from tier 9 and lower `l10n_*` addons are 6 from `l10n_us_account` (`l10n_us_jurisdiction_type`, `l10n_us_state_id`, `l10n_us_county_id`, `l10n_us_city_id`, `l10n_us_exempt_parent_tax_id`, `l10n_us_nontaxable_parent_tax_id`; its `l10n_us_exempt_tax_ids` and `l10n_us_nontaxable_tax_ids` are One2many inverses, not columns), 2 from `l10n_account_withholding_tax` (`is_withholding_tax`, `withholding_sequence_id`), 2 from `l10n_mx` and 1 from `l10n_ke`. They are sidecar columns only; `account_tax` has none of them.
