# pkg-db B5b — Static Evidence Check (no schema changes)

Date: 2026-12-04
Status: static audit only (no DB workload/EXPLAIN available in this pass)

## Static FK-index coverage check (core hot tables)

Method: parsed Prisma model blocks and compared relation FK fields to first columns of @@index/@@unique/@id.

| Model | File | Relation fields checked | Missing FK-leading index candidates |
|---|---|---:|---|
| MailMessage | `packages/pkg-db/prisma/models/mail.prisma` | 8 | none found (heuristic) |
| AccountMoveLine | `packages/pkg-db/prisma/models/account/account.prisma` | 19 | none found (heuristic) |
| StockMoveLine | `packages/pkg-db/prisma/models/stock_movement.prisma` | 12 | none found (heuristic) |
| SaleOrderLine | `packages/pkg-db/prisma/models/sale/sale.prisma` | 10 | none found (heuristic) |
| PurchaseOrderLine | `packages/pkg-db/prisma/models/purchase/purchase.prisma` | 5 | none found (heuristic) |

## Conclusion

- No obvious safe PG19/index optimization applied.
- No schema/migration changes made.
- Next real B5b step requires workload evidence (EXPLAIN, query frequency, write-cost tradeoff) before adding/dropping indexes or changing null/unique semantics.

## Guardrails respected

- No mass Prisma reorder.
- No migration history rewrite.
- No semantic DB changes without evidence + migration + DIFF/ADR.
