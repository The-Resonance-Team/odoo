# DIN 5008 repair localization behavior

`packages/addon-l10n-din5008-repair` ports the pure, DB-free behavior of
Odoo 20's `l10n_din5008_repair` addon, which layers the DIN 5008 document
layout over the repair-order report. The public entry point is
`packages/addon-l10n-din5008-repair/index.ts`; implementation stays private
under `lib/`. ORM loading, view inheritance, QWeb rendering and translations
are not ported.

The base layout is `packages/addon-l10n-din5008` (ledger entry:
[DIN 5008 localization](l10n-din5008.md)). It is not a dependency of this
package: the ported functions take plain values, so the two packages stay
independently importable.

Status is per method, not general parity. "Verified" means the listed cases
are checked against expected values transcribed from the Odoo source; no Odoo
unit tests ship for this addon. "Unknown" means no evidence.

## Method mapping

| Odoo 20 unit | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `o and o._name == 'repair.order'` guard | `l10n_din5008_repair/report/din5008_repair_templates.xml:4,24`, `din5008_repair_order_layout.xml:6` | `isRepairOrder` | **Ported, verified** for a repair.order record, another model, null and undefined. The record stays in the caller. |
| `l10n_din5008_printing_date` default | `l10n_din5008_repair/models/repair.py:6` | `printingDateDefault` | **Ported, verified** that the context_today day passes through and a malformed day throws. The timezone conversion is the caller's. |
| `din5008_document_information` block | `din5008_repair_templates.xml:5-21` | `repairInformationRows` | **Ported, verified** for the row order, the conditional product and lot rows, the always-rendered printing-date row with the dd.MM.yyyy format, and the empty block of another model. The markup is out of scope. |
| `din5008_document_title` | `din5008_repair_templates.xml:23-28` | `repairDocumentTitle` | **Ported, verified**: draft is "Repair Quotation", every other state "Repair Order", another model null. |
| Address block and VAT line | `din5008_repair_order_layout.xml:6-17` | `repairAddressBlockPlan`, `taxIdLabel` | **Ported, verified** for the partner guard, the fixed contact field list with no_marker, the VAT-line condition and the vat_label fallback to "Tax ID". The contact widget rendering is out of scope. |

## Intentional differences (rewrite)
- The ported functions take plain values instead of recordsets, so the model
  guard is explicit (`_name`) rather than implicit in QWeb.
- `context_today` is the caller's input: the package does not know the user
  timezone.

## Unknown
- Whether `repair.order` in the rewrite exposes every field the templates read
  (`product_id`, `lot_id`, `partner_id.contact_address`) - the repair addon is
  not part of this repository yet.
