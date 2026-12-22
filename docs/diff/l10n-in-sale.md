# India sale localization behavior

Odoo 20 `l10n_in_sale` is small: `models/sale_order.py` (79 lines),
`models/sale_order_line.py` (15), `wizard/sale_make_invoice_advance.py` (14),
one view, a demo product XML and translations. The rewrite lives in
`packages/addon-l10n-in-sale`: one root entry point, `index.ts`, with the
implementation private under `lib/`. Tests import only the root file. The
package imports `@odoo/pkg-tax/fiscal-position` (the existing port of
`account`'s fiscal-position matching) and no other addon, so it has no addon
tier in `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. "Ported" means the pure body is in the package and
unit-tested; it does not mean the ORM wiring, the chart data or the views are
ported. Inputs are plain data interfaces mirroring the Odoo fields
(`lib/types.ts`); recordsets become opaque ids the caller resolves.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_in_reseller_partner_id` field and its domain | `models/sale_order.py:10-11` | `resellerPartnerDomain` | **Ported, verified** as the domain: a VAT partner of the order company or of no company. The field storage and the view's `invisible`/`readonly` attributes are out of scope. |
| `_get_partner_fiscal` (nested) | `models/sale_order.py:16-22` | `partnerFiscalPositionId` | **Ported, verified**: shipping partner, else invoice partner, else order partner, else null. The `with_company` property read is the caller's input. |
| `_get_fiscal_state` (nested) | `models/sale_order.py:24-45` | `fiscalStateForSaleOrder` | **Ported, verified** for the SEZ treatment, shipping-partner selection by commercial entity, foreign country, state/commercial/company fallbacks, non-Indian state country and the null state. |
| `in_orders.grouped(_get_partner_fiscal)` and the manual assignment | `models/sale_order.py:52-56` | `computeSaleOrderFiscalPositions` | **Ported, verified**: manual positions win and are grouped in first-appearance order. |
| `orders_without_fiscal.grouped(_get_fiscal_state)` and the per-company assignment | `models/sale_order.py:61-73` | `computeSaleOrderFiscalPositions` | **Ported, verified**: state grouping, the virtual partner, per-company resolution and Odoo's null assignment when nothing matches. Multi-company orders resolve against each company's own state. |
| `_get_fiscal_position` (called at :71-73) | `account/models/partner.py:259-291` | `getFiscalPosition` from `@odoo/pkg-tax/fiscal-position` | **Reused, not re-ported**: pkg-tax already ports the manual position, delivery replacement and auto-apply validators (vat, zip, state, country, country group). No new claim about it is made here. |
| `super()._compute_fiscal_position_id()` for non-Indian orders | `sale/models/sale_order.py:609-624` | none | **Gap / delegated**: the standard sale compute is not called. `computeSaleOrderFiscalPositions` returns source `standard` and a null id for those orders, which is not a claim about their real value. |
| `_prepare_invoice` | `models/sale_order.py:75-79` | `prepareSaleInvoiceValues` | **Ported, verified**: for an Indian order the reseller id is added, including Odoo's False (null) when empty; non-Indian orders add nothing. |
| `_prepare_invoice_values` (advance payment wizard) | `wizard/sale_make_invoice_advance.py:10-14` | `prepareAdvanceInvoiceValues` | **Ported, verified but latent**: the reseller is added only when set. Odoo 20's sale wizard no longer defines `_prepare_invoice_values`; it calls `_prepare_down_payment_invoice_values` (`sale/wizard/sale_make_invoice_advance.py:207-215`), so this override is unreachable in Odoo 20. |
| `_affects_qty_invoiced` | `models/sale_order_line.py:9-15`, sale hook `sale/models/sale_order_line.py:2396-2405` | `affectsQtyInvoiced` | **Ported, verified**: the sale decision is an input, and a `price_adjustment` move keeps the invoiced quantity. The quantity computation itself stays in addon-sale. |
| `view_order_form_inherit_l10n_in_sale` | `views/sale_order_views.xml` | none | **Out of scope**: view arch, groups, `invisible` and `readonly` modifiers. |
| Demo product data, `i18n/` | `data/product_demo.xml`, `i18n/` | none | **Out of scope**: data loading and translations. |

## The fiscal-position decision

For an Indian order (`countryCode === 'IN'`):

1. `partnerFiscalPositionId` takes the shipping partner's manual position,
   else the invoice partner's, else the order partner's. A group with a
   position is assigned it directly.
2. Every other order gets a fiscal state. The invoice partner is considered
   first (else the order partner); a `special_economic_zone` treatment returns
   `l10n_in.state_in_oc`. The place of supply is the shipping partner when its
   commercial entity matches, otherwise the partner considered; a non-Indian
   country returns Odoo's virtual 'Not India' state (country code `'!!'`).
   Otherwise the state is the partner state, then the commercial partner
   state, then the company state, kept only when its country (or the order's
   country code) is India.
3. The virtual partner (`state_id`, `country_id`) is matched against the
   active auto-apply fiscal positions of each order company, in
   `(sequence, id)` order, with pkg-tax's `getFiscalPosition`.

With the `l10n_in` chart positions (`l10n_in/models/template_in.py:61-117`),
Gujarat is intra-state, Maharashtra inter-state, a foreign state export and the
SEZ treatment the SEZ position. Because `l10n_in.inter_state_group` excludes
`state_in_oc` (`l10n_in/data/res_country_group.xml`) while the SEZ position
names it, a partner in that state without the SEZ treatment matches the SEZ
position; this is Odoo's behavior and is pinned by a test.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-in-sale/tests/`, transcribed
from `l10n_in_sale/tests/test_l10n_in_sale_fiscal_position.py`,
`test_l10n_in_sale_qty_invoiced.py` and the chart data: intra-state,
inter-state, export for a foreign partner with and without a state, SEZ,
manual partner positions (including the shipping precedence), invoice-partner
changes, state fallbacks, the TIN 96 state, multi-company resolution,
grouping of several orders, a non-Indian order, no matching position, no
company input, inactive positions, the reseller domain, both invoice-value
builders and both `_affects_qty_invoiced` branches.

Unknown or not implemented:

- ORM fields, compute/store/depends wiring, recompute triggers, recordset
  iteration, access rules, constraints and translations. `with_company`
  property resolution is an input, not modelled.
- The standard sale fiscal-position compute for non-Indian orders.
- The actual chart data in a database and the fiscal-position search results
  in a live Odoo: pkg-tax's matching is reused, not differential-tested here.
- The view, its groups and modifiers, demo data and translations.
- Odoo's Python recordset equality and truthiness are modelled with null
  values; ids are opaque numbers, and string ids from pkg-tax are refused.

Evidence: `odoo-old/addons/l10n_in_sale/`,
`odoo-old/addons/l10n_in/` (chart, country group, common test setup),
`odoo-old/addons/account/models/partner.py`,
`odoo-old/addons/sale/models/sale_order.py` and
`sale/models/sale_order_line.py`, `packages/pkg-tax/fiscal-position.ts`, and
the tests under `packages/addon-l10n-in-sale/tests/`.
