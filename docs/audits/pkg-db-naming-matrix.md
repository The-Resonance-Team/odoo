# pkg-db Naming Matrix (core domains)

Date: 2026-12-04
Status: evidence-backed doc (no schema/migration changes)

## Core domain physical-name matrix

| Domain | Prisma file | Example models | `@@map` present? | Observed physical naming | Odoo-expected physical names (reference) | Notes |
|---|---|---|---:|---|---|---|
| base/partners | `packages/pkg-db/prisma/models/partners.prisma` | Partner, Company, User | No | PascalCase model/table names (quoted) | `res_partner`, `res_company`, `res_users` | Pre-S11 style; SQL columns are snake_case via `@map` (see DIFF naming entry). |
| account | `packages/pkg-db/prisma/models/account/account.prisma` | AccountAccount, AccountMove, AccountMoveLine | No | PascalCase model/table names | `account_account`, `account_move`, `account_move_line` | Core accounting tables remain PascalCase physical names. |
| purchase | `packages/pkg-db/prisma/models/purchase/purchase.prisma` | PurchaseOrder, PurchaseOrderLine | No | PascalCase model/table names | `purchase_order`, `purchase_order_line` | No table-map in this file. |
| sale | `packages/pkg-db/prisma/models/sale/sale.prisma` | SaleOrder, SaleOrderLine | Yes | snake_case Odoo physical names via `@@map` | `sale_order`, `sale_order_line` (+ join rel maps) | Example of S11+ exact-name direction. |
| stock | `packages/pkg-db/prisma/models/stock_movement.prisma` | StockMove, StockMoveLine, StockPicking | No | PascalCase model/table names | `stock_move`, `stock_move_line`, `stock_picking` | Core stock movement still PascalCase. |
| mail | `packages/pkg-db/prisma/models/mail.prisma` | MailMessage, MailFollower, MailMail | No | PascalCase model/table names | `mail_message`, `mail_followers`, `mail_mail` | Mail core still PascalCase. |

## Contract implication

- Any raw SQL/report/import tooling must not assume Odoo physical table names globally.
- Use Prisma model/client for app access where possible; when raw SQL is required, use the actual physical name per domain.
- A future rename to Odoo physical names would be a breaking migration project (requires staged migration, compatibility views/aliases decision, and DIFF/ADR).

## Evidence

- `docs/DIFF.md` “Implemented naming difference”
- `docs/diff/modern-schema-rewrite.md`
- `docs/audits/pkg-db-b5-naming-pg19.md`
