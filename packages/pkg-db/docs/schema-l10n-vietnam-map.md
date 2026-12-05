# Vietnam localization storage map (slice S21)

> Later changes to this slice are explained in [storage map status](README.md#storage-map-status).

Slice S21 is the eighth family of the stack part 2. It ports the 4 Vietnam addons that slice S10 deferred because their tier is 10 or above:
`l10n_vn` (tier 10), `l10n_vn_edi_viettel` (11), `l10n_vn_edi_viettel_pos` and `l10n_vn_edi_viettel_stock` (12). Vietnam is a priority country (user decision).
The slice stores data only. It does not build a chart of accounts, call the Viettel SInvoice API, issue or cancel an e-invoice, or generate a VietQR code, and a mapped field
does not establish import support or Odoo behavior parity. Charts of accounts and taxes are deployment data, not tables.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006), so core
tables (`Company`, `Partner`, `AccountMove`, `StockPicking`, ...) gain no Vietnam column; the new table carries the exact Odoo table name through `@@map` (Q5) and keeps its
Prisma identifier; sidecars keep the Prisma model name as the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: S21 slice. The current addon/tier contract is in [`prisma/addons.json`](../prisma/addons.json) and is checked by [`addon-tiers.test.ts`](../tests/addon-tiers.test.ts).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the reference profile.

## New tables (1)

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `l10n_vn_edi_viettel_sinvoice_symbol` | `L10nVnEdiViettelSinvoiceSymbol` | l10n_vn_edi_viettel (11) | 7 |

## Sidecars (11, 34 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_journal` | `AccountJournalL10nVnEdiViettel` | l10n_vn_edi_viettel (11) | 1 |
| `account_move` | `AccountMoveL10nVn` | l10n_vn (10) | 1 |
| `account_move` | `AccountMoveL10nVnEdiViettel` | l10n_vn_edi_viettel (11) | 10 |
| `pos_config` | `PosConfigL10nVnEdiViettelPos` | l10n_vn_edi_viettel_pos (12) | 2 |
| `pos_order` | `PosOrderL10nVnEdiViettelPos` | l10n_vn_edi_viettel_pos (12) | 1 |
| `res_company` | `CompanyL10nVnEdiViettel` | l10n_vn_edi_viettel (11) | 5 |
| `res_company` | `CompanyL10nVnEdiViettelPos` | l10n_vn_edi_viettel_pos (12) | 1 |
| `res_company` | `CompanyL10nVnEdiViettelStock` | l10n_vn_edi_viettel_stock (12) | 2 |
| `stock_move` | `StockMoveL10nVnEdiViettelStock` | l10n_vn_edi_viettel_stock (12) | 1 |
| `stock_picking` | `StockPickingL10nVnEdiViettelStock` | l10n_vn_edi_viettel_stock (12) | 9 |
| `stock_warehouse` | `StockWarehouseL10nVnEdiViettelStock` | l10n_vn_edi_viettel_stock (12) | 1 |

## Not ported

- Tax-blocked (Q6): none new in this family. No table or column of the family points at `account_tax`, `account_tax_group`,
  `account_fiscal_position*` or `account_tax_repartition_line`. Those earlier tax omissions were superseded by the tax-schema follow-up (`t15_website_event_booth_sale_exhibitor__account_tax*`); see [the current tax map](schema-tax-map.md).
- `res_partner_bank.proxy_type` (`l10n_vn`): the column is already stored by the `account_qr_code_emv` sidecar `PartnerBankAccountAccountQrCodeEmv`; `l10n_vn` only adds the selection values
  `merchant_id`, `payment_service`, `atm_card` and `bank_acc`. The selection is open (no CHECK), so no change is needed.
- `res_partner.invoice_edi_format` (`l10n_vn_edi_viettel`): a computed, non-stored selection that only gains the value `vn_sinvoice`; the stored backing column is
  `invoice_edi_format_store` (`account` sidecar, already ported). Not in the live capture as `invoice_edi_format`, so not ported.
- The deferred table `l10n_vn_edi_viettel_sinvoice_symbol` is ported; no deferred table is skipped.

## Credentials (ADR 0009)

`CompanyL10nVnEdiViettel.l10n_vn_edi_password` (SInvoice account password) and `l10n_vn_edi_token` (access token stored by the server) hold only `enc:v1:` ciphertext, with
CHECKs in `t11_l10n_vn_edi_viettel__z_secret_ciphertext`. `l10n_vn_edi_username` is an account identifier and stays plain.

## Indexes and constraints

- 4 new CHECKs: 2 closed selections on `l10n_vn_edi_adjustment_type` and `l10n_vn_edi_invoice_state`, and the 2 ciphertext CHECKs.
- 1 unique key: `l10n_vn_edi_viettel_sinvoice_symbol (name, invoice_template_code, company_id)` (Odoo `_name_template_uniq`).
- Not ported: the `@api.constrains` rule that forbids changing a symbol after invoices used it, and the Vietnam `proxy_type` constraint.
