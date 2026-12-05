# Base sequences and product-extension schema coverage

This slice maps stored metadata only. It does not allocate Odoo sequence
numbers, create PostgreSQL sequence objects at runtime, compute partner
pricelists, install addons, or grant permissions. Evidence:
`odoo-old/odoo/addons/base/models/ir_sequence.py` and
`odoo-old/addons/product/models/res_partner.py`, with the installed
`res_partner` column shape verified in the PostgreSQL 17 product profile.

| Odoo model or extension              | Rewrite model             | Mapped fields                                                                                                                      | Deferred                                                                                                                                       |
| ------------------------------------ | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ir.sequence`                        | `RecordSequence`          | Name, code, implementation, active, prefix/suffix, next number, increment, padding, optional company, date-range flag, timestamps. | PostgreSQL sequence creation/alteration, number allocation, no-gap locking, interpolation, defaults, and access checks.                        |
| `ir.sequence.date_range`             | `RecordSequenceDateRange` | Canonical sequence, date bounds, next number, timestamps, unique sequence/date range.                                              | Runtime subsequence creation, allocation, locking, and actual-next computation.                                                                |
| `product` extension of `res.partner` | `PartnerProductPricelist` | Canonical partner and company scope with optional assigned product pricelist, timestamps, unique partner/company scope.            | Computed `property_product_pricelist`, country fallback, manual-set computation, commercial synchronization, and pricelist selection behavior. |

The partner extension's company-dependent assignment is represented as one
canonical partner/company row rather than duplicating Partner records. A null
pricelist means no explicit assignment; it does not mean a computed default has
been evaluated. Sequence storage does not imply that number generation or
scheduling is implemented.

The remaining product extensions are explicitly unimplemented:
`res.company` default-pricelist creation and currency-change behavior;
`res.currency` group activation and pricelist archival; `res.groups` light-group
XML IDs; `res.country.group` membership is already stored by
`ProductPricelistCountryGroup`; `ir.attachment` automatic product-document
creation; and the transient `res.config.settings` fields. These are behavior
hooks, not additional independent stored models, and are not claimed complete.

## Modern rewrite (migration `20261128390000_modern_base_core`)

`RecordSequence`, `RecordSequenceDateRange` and `PartnerProductPricelist` ids are
`GENERATED ALWAYS AS IDENTITY` and their timestamps are `timestamptz(6)`.
`RecordSequence.implementation` is limited to `standard` and `no_gap`.
`RecordSequenceDateRange` rejects reversed dates and overlapping ranges of one
sequence through `EXCLUDE USING gist` (`btree_gist`). Odoo has no such check, so this is an
intentional stricter rule. Details, evidence and status: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core).
