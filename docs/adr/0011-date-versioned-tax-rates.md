# Date-versioned tax rates

Each tax has one or more rate versions. A rate version carries the values that
change over time (rate or fixed amount, and the other computation inputs
chosen at implementation) with `effective_from` and `effective_to` dates.
PostgreSQL enforces that versions of one tax do not overlap, using a temporal
constraint (`WITHOUT OVERLAPS`). Every tax starts with one open-ended version,
so data imported from Odoo works unchanged.

The version that applies is chosen by date:

- an invoice uses `taxable_supply_date` when present, otherwise `invoice_date`;
- sales, purchase and point-of-sale documents use their document date;
- an undated draft uses today's date.

A draft recomputes with the version effective on its document date. A posted
entry never changes when versions are added or edited later. Accountants create
versions in the interface. A localization may ship a known version only when
someone supplies the effective dates and the legal text. Each such version is
tracked as a `ready-for-human` ticket (for example the Vietnam VAT reduction
from 10% to 8% for stated windows).

## Considered options

- **Rate versions per tax (selected):** one tax row keeps its identity for
  document lines and reports, and history is queryable.
- **Copy the tax with a new rate when it changes (Odoo practice):** no new
  schema, but history is spread over unrelated rows, drafts keep the old rate
  until someone swaps taxes by hand, and reports cannot see one tax over time.
- **Ledger in code:** rejected with ADR 0010.

## Consequences

This is new behavior, not parity. Odoo has no effective dates on a tax. The
`WITHOUT OVERLAPS` constraint needs PostgreSQL 18 or later and a hand-written
migration, because Prisma does not model it. Whether the Prisma version in use
tolerates the constraint under the drift gate is not verified. The computation core
of the tax package takes the selected version as an input and does no I/O. Edge cases to settle at implementation: a document
dated before every version, and the first version's start date for imported
taxes.

## DIFF.md entries

- [Rate versions](../diff/tax.md#tax-design-adrs-0010-to-0013)
