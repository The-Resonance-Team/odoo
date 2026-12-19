# Event CRM Sale

## Scope

Odoo 20 `event_crm_sale` bridges event registrations to CRM leads through
their sale orders: it overrides `event.registration._get_lead_grouping` so
that registrations of one sale order form one lead group, and so that an
existing lead of that rule and sale order is updated instead of duplicated
when new registrations arrive.

The rewrite adds `packages/addon-event-crm-sale`: one root entry point,
`packages/addon-event-crm-sale/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-event-crm-sale` sits in tier 5, above
`addon-event` (tier 3) and the tier 4 `addon-event-crm` and
`addon-event-sale` it conceptually builds on.

The package depends on `@odoo/addon-event-crm` for the base grouping
(`getLeadGrouping`) and its recordset types, and on nothing else at runtime:
the sale order link is a plain id, and the base grouping is composed rather
than re-ported. The ORM searches, the lead writes, mail and UTM stay with the
caller; the searches' results are inputs.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/event_crm_sale/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-event-crm-sale` and unit-tested;
it does not mean the ORM wiring, views, data or DML around it is ported.

## Method mapping

### `event.registration` (`models/event_registration.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_lead_grouping` | `12-49` | `getLeadGroupingWithSaleOrders`, `registrationSaleOrderIds` | **Ported**: the sale-order split (:19), the base event/create-date grouping for the other registrations (:20, `addon-event-crm`'s `getLeadGrouping`), the per-rule sale-order groups in first-seen order with registrations sorted by id (:32-38), and the existing leads of the rule whose `registration_ids.sale_order_id` equals the group's sale order (:44), appended after the base groups (:46-47). The two searches (:24-30) are the caller's: the related leads are an input carrying their `registration_ids.sale_order_id` ids, which `registrationSaleOrderIds` builds from a registration to sale order map. **Out of scope**: the lead writes that consume the existing leads in `event_crm._run_on_registrations` (`event_crm/models/event_lead_rule.py:184-191`), mail and UTM. Evidence: `tests/test_event_crm_flow.py:11-45` (`test_lead_generation_double_event_match`: one sale order over two events creates two leads, one per event) mirrored at grouping level in `tests/lead-grouping.test.ts`; `addons/test_event_full/tests/test_event_crm.py:44-80` (`test_event_crm_sale_customer`: confirming the order adds registrations to the same group and updates the one existing lead) and `:82-122` (`test_event_crm_sale_mixed_group`: two sale orders in one create give separate leads); `addons/event_sale/tests/test_event_sale.py:113-160` (`test_event_crm_sale`). |

### Module data

| Odoo 20 item | Source | Status and evidence |
| --- | --- | --- |
| Manifest | `__manifest__.py` | **Out of scope**: module metadata. It depends on `event_crm` and `event_sale` and auto-installs; the composition lives in this package's imports and docs. |
| Lead rule view inheritance | `views/event_lead_rule_views.xml` | **Out of scope**: UI. It unhides `lead_creation_basis` in the list and form views. |

## Gaps and unknowns

- The base event grouping is `addon-event-crm`'s port; this package only
  composes it. If that port changes, the grouping here follows it.
- The searches stay in the caller: it must pass the related leads of the
  rules, with the deduplicated `registration_ids.sale_order_id` ids. A
  registration missing from the map given to `registrationSaleOrderIds`
  counts as an unset sale order link.
- Odoo compares recordsets (`lead.registration_ids.sale_order_id ==
  sale_order`); the port compares the precomputed id list, so a lead whose
  registrations span two sale orders never matches, exactly like the
  recordset equality.
- The update branch of `_run_on_registrations` writes the lead description
  and registration links; it is DML and out of scope, but the existing lead
  ids it needs are returned in each group.
