# Date-versioned tax rates

Each tax has one or more rate versions. In Wave 0, each rate version carries
only its calculation type and numeric amount; formula, accounts, repartition
lines, tags and other tax configuration remain shared on the tax and are not
versioned in Wave 0. A rate version has inclusive `effective_from` and
`effective_to` dates, so a version applies on both its start and end dates.
PostgreSQL enforces that versions of one tax do not overlap, using a temporal
constraint (`WITHOUT OVERLAPS`). Every tax starts with one unbounded version
valid for all days, so data imported from Odoo works unchanged. Imported and
default-data taxes without provided dates likewise begin with a version valid
for all days. That all-time starting version is an Odoo-compatibility starting
point, not proof of historical legal validity or of legal historic rates.

The version that applies is chosen by date:

- an invoice uses `taxable_supply_date` when present, otherwise `invoice_date`;
- sales, purchase and point-of-sale documents use their document date;
- an undated draft uses today's date.

A document date with no matching version returns a clear error. There is no
nearest-version or current-rate fallback.

A draft recomputes with the version effective on its relevant document date on
edit/save and immediately before posting. Editing a version does not bulk-update
drafts; recomputation happens when a draft is saved or posted. A posted entry
never changes when versions are added or edited later.

Accountants create versions in the interface. Confirmed single-interval example:
a tax with a single all-time 10% version, to which an accountant adds 8% for
July 1 to December 31, must show the proposed split — 10% before July 1, 8%
during the period, 10% after December 31 — and require accountant confirmation
before writing anything. The result has no overlapping versions. Behaviour for
more complex edits involving multiple overlaps is not yet specified; do not
assume unapproved behaviour for those cases.

A localization may ship a known version only when someone supplies the effective
dates and the legal text. Each such version is tracked as a `ready-for-human`
ticket. In the Odoo source at `67611077d3ee`, Vietnam supplies 8% and 10% as
separate tax records with no effective dates; their dates and legal text must
not be invented.

## Considered options

- **Rate versions per tax (selected):** one tax row keeps its identity for
  document lines and reports, and history is queryable.
- **Copy the tax with a new rate when it changes (Odoo practice):** no new
  schema, but history is spread over unrelated rows, drafts keep the old rate
  until someone swaps taxes by hand, and reports cannot see one tax over time.
- **Ledger in code:** rejected with ADR 0010.

## Consequences

This is new behavior, not parity: an intentional difference from Odoo, not Odoo
parity. Odoo at `67611077d3ee` has one mutable tax amount and no date-based rate
version. The user approved implementing this behavior in Wave 0; approval does
not mean it is built yet. The `WITHOUT OVERLAPS` constraint needs PostgreSQL 18
or later and a hand-written migration, because Prisma does not model it. Whether
the Prisma version in use tolerates the constraint under the drift gate is not
verified. The computation core of the tax package takes the selected version as
an input and does no I/O. Two former edge cases are now settled above: a document
date with no matching version is a clear error with no fallback, and imported
taxes without provided dates start with an all-time version. In the source, the
normal chart-template workflow auto-creates accounts and tags; users must not be
told they have to pre-create them.

## DIFF.md entries

- [Rate versions](../diff/tax.md#tax-design-adrs-0010-to-0013)
