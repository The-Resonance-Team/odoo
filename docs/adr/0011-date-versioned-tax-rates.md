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
- **Chart-template recreation on a material change (verified Odoo path):**
  Odoo's chart-template reload path can retain the old tax row and recreate a
  new one when the template changes materially. The comparison is in
  `odoo-old/addons/account/models/chart_template.py:362-369,401-410`, and the
  regression test is `odoo-old/addons/account/tests/test_chart_template.py:568-587`.
  This is evidence for chart-template reloads only; it is not evidence that
  every manual rate edit uses `.copy()` or that draft behavior is universal.
- **Ledger in code:** rejected with ADR 0010.

## Consequences

This is new behavior, not parity. Odoo has no effective dates on a tax. The
verified Odoo evidence above is limited to chart-template reload/recreation;
the effect of a manual rate edit on existing drafts remains Unknown. The
`WITHOUT OVERLAPS` constraint needs PostgreSQL 18 or later and a hand-written
migration, because Prisma does not model it. Whether the Prisma version in use
tolerates the constraint under the drift gate is not verified. The computation core
of the tax package takes the selected version as an input and does no I/O. Edge cases to settle at implementation: a document
dated before every version, and the first version's start date for imported
taxes.

## DIFF.md entries

- [Rate versions](../DIFF.md#tax-design-adrs-0010-to-0013)
