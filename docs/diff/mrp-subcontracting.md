# MRP subcontracting

Pure `mrp_subcontracting` behavior lives in `packages/addon-mrp-subcontracting/lib/`
and is exported from `@odoo/addon-mrp-subcontracting`. The functions take plain
values: no ORM, recordset, database or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/mrp_subcontracting/` unless stated otherwise).

"Ported, verified" means the listed unit test asserts the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Seams

- **`addon-uom`** (`packages/addon-uom`): UoMs are the `UnitOfMeasure`
  plain value, `_compute_quantity` is `computeQuantity` and
  `_compute_price` is `computePrice`. A UoM's rounding precision is
  caller-resolved.
- **Domains** are `OdooDomain`, Odoo search domains in prefix notation
  (shared by `addon-event`'s `domain.ts`).
- **Relations** are `bigint` ids or `null`; **datetimes** are `Date`
  instants on Odoo's naive-UTC timeline; **translated labels** are inputs.
- Comparisons that need an ORM UoM (`uom.compare`, `is_zero`) are caller
  callbacks or booleans (`UomEqual`, `isQuantityZero`, `compareToZero`).
  `_read_group` searches are replaced by the caller supplying the grouped
  rows.

## `mrp_bom.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `type` selection value and `ondelete` | `:10-12` | `SUBCONTRACT_BOM_TYPE`, `subcontractBomTypeOnDelete` | **Ported, verified**: the selection value and the `{type: normal, active: false}` write. Evidence: `tests/subcontract-bom.test.ts`. |
| `subcontractor_ids` field | `:13` | None | **Gap**: a many2many storage field; its ids are inputs of `findSubcontractBom`. |
| `_bom_subcontract_find` | `:16-23` | `findSubcontractBom`, `matchesSubcontractBom` | **Ported, verified** for the domain predicates (product or template BoM, active, company in `[False, company]`, picking type in `[id, False]`, type, subcontractor `parent_of`) and the `sequence, product_id, id` first match. Gaps: `_bom_find_domain` is `mrp`'s and is not imported; the partner ancestor ids and the search are the caller's. Evidence: `tests/subcontract-bom.test.ts`. |
| `_check_subcontracting_no_operation` | `:25-27` | `checkSubcontractingNoOperation` | **Ported, verified**: a subcontract BoM with operations or by-products is rejected. Gap: the `ValidationError` and its translated message. Evidence: `tests/subcontract-bom.test.ts`. |

## `mrp_production.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_move_line_raw_ids` | `:25-27` | None | **Gap**: an ORM compute over `move_raw_ids.move_line_ids`; the inverse below is the behavior that matters. |
| `_compute_bom_product_ids` | `:29-31` | `computeBomProductIds` | **Ported, verified**: the many2many assignment deduplicates BoM line products, first occurrence kept. Evidence: `tests/subcontract-production.test.ts`. |
| `_inverse_move_line_raw_ids` | `:33-53` | None | **Gap**: groups lines by product, computes per-product quantities in the product UoM, creates additional raw moves and unlinks leftover lines. Its line grouping and quantities are plain values, but it writes moves and links recordsets throughout. |
| `write` | `:55-98` | `checkPortalProductionWrite`, `planSubcontractDateStart`, `shouldPropagateSubcontractQty`, `shouldSyncSubcontractReceipt` | **Ported (partial)**: the portal field allow-list, the `from_subcontract` start-date shift by the BoM produce delay, and the two `mrp_subcontracting` context guards. Gaps: the `change.production.qty` wizard call, the assign, the receipt move-line/quantity sync and the `AccessError`. Evidence: `tests/subcontract-production.test.ts`. |
| `action_merge` | `:100-103` | `canMergeProductions` | **Ported, verified**: any subcontracted MO refuses the merge. Gap: the `ValidationError`. Evidence: `tests/subcontract-production.test.ts`. |
| `pre_button_mark_done` | `:105-108` | `markDoneContext` | **Ported, verified**: a subcontracted MO is marked done with `skip_consumption`. Evidence: `tests/subcontract-production.test.ts`. |
| `_should_postpone_date_finished` | `:110-111` | `shouldPostponeDateFinished` | **Ported, verified**: a subcontracted MO never postpones. Evidence: `tests/subcontract-production.test.ts`. |
| `_has_workorders` | `:113-117` | `hasWorkorders` | **Ported, verified**: a subcontractor means no workorders. Evidence: `tests/subcontract-production.test.ts`. |
| `_get_subcontract_move` | `:119-120` | None | **Gap**: a recordset filter over finished moves; the caller filters the moves it holds. |
| `_get_writeable_fields_portal_user` | `:122-123` | `PORTAL_WRITEABLE_FIELDS` | **Ported, verified**: the four portal fields. Evidence: `tests/subcontract-production.test.ts`. |
| `action_split_subcontracting` | `:125-140` | `planSplitSubcontracting` | **Ported, verified**: missing lot and already-received errors, no move, create a lotless line when every line has a lot, then show details. Gaps: the two `UserError`s and the line create. Evidence: `tests/subcontract-production.test.ts`. |

## `mrp_unbuild.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `button_unbuild` | `:10-14` | `checkUnbuildAllowed` | **Ported, verified**: a subcontracted MO cannot be unbuilt. Gap: the `UserError`. Evidence: `tests/subcontract-misc.test.ts`. |

## `product.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_subcontractor` field | `:9` | None | **Gap**: a non-stored computed boolean; its value comes from the compute below. |
| `ProductSupplierinfo._compute_is_subcontractor` | `:11-18` | `isSubcontractorSupplier` | **Ported, verified**: variant BoMs plus template BoMs that are template-wide or target the seller product/variants, then the partner membership. The `variant_bom_ids` and `bom_ids` relations are caller inputs. Evidence: `tests/subcontract-partner.test.ts`. |
| `ProductProduct._prepare_sellers` | `:20-26` | `filterSellersForSubcontractors` | **Ported, verified**: filter on the given subcontractor ids, no filter for an empty list (Python truthiness). Gap: `super()._prepare_sellers` is the caller's seller list. Evidence: `tests/subcontract-partner.test.ts`. |

## `res_company.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `subcontracting_location_id` field | `:9` | None | **Gap**: a many2one storage field. |
| `_create_missing_subcontracting_location` | `:13-16` | None | **Gap**: an ORM search over companies and a loop over `_create_subcontracting_location`. |
| `_create_per_company_locations` | `:18-20` | None | **Gap**: an ORM hook that calls the create below. |
| `_create_subcontracting_location` | `:22-33` | `subcontractingLocationValues`, `subcontractorLocationDefault` | **Ported (partial)**: the location values (caller's translated name, internal usage, company) and the company-dependent partner default. Gaps: the `stock.location` create and the `ir.default` write. Evidence: `tests/subcontract-company.test.ts`. |

## `res_partner.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `property_stock_subcontractor` field | `:9-13` | None | **Gap**: a company-dependent many2one storage field; its id is an input everywhere. |
| `is_subcontractor`, `bom_ids`, `production_ids`, `picking_ids` fields | `:14-18` | None | **Gap**: non-stored computed fields; their values come from the computes below. |
| `_compute_bom_ids` | `:20-27` | `collectPartnerLinkedIds` | **Ported, verified** for the grouping match (partner itself or a child collects the group ids). Gaps: the `_read_group` search and the many2many assignment. Evidence: `tests/subcontract-partner.test.ts`. |
| `_compute_production_ids` | `:29-36` | `collectPartnerLinkedIds` | **Ported, verified**: same match, on the subcontractor of productions. Evidence: `tests/subcontract-partner.test.ts`. |
| `_compute_picking_ids` | `:38-45` | `collectPartnerLinkedIds` | **Ported, verified**: same match, on the partner of pickings. Evidence: `tests/subcontract-partner.test.ts`. |
| `_search_is_subcontractor` | `:47-52` | `searchIsSubcontractorDomain` | **Ported, verified**: only `in`, returning the `id in subcontractor ids` domain. Gap: the ORM search of subcontracting BoMs. Evidence: `tests/subcontract-partner.test.ts`. |
| `_compute_is_subcontractor` | `:54-62` | `isSubcontractor` | **Ported, verified**: a portal user and a non-zero subcontracting BoM count. Gaps: `_is_portal` and the `search_count`. Evidence: `tests/subcontract-partner.test.ts`. |

## `stock_location.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `subcontractor_ids` field | `:10` | None | **Gap**: a one2many storage field. |
| `_check_subcontracting_location` | `:13-18` | `checkSubcontractingLocation` | **Ported, verified**: the company location cannot be altered; a subcontract location must be internal. Gaps: `is_subcontract()` and the `ValidationError`s. Evidence: `tests/subcontract-location.test.ts`. |
| `_check_access_putaway` | `:20-25` | shouldCheckPutawayWithSudo | **Ported, verified**: a subcontractor partner uses sudo. Gap: the `sudo()` call itself. Evidence: `tests/subcontract-location.test.ts`. |
| `is_subcontract` | `:27-30` | `isSubcontractLocation` | **Ported, verified**: the location is the company's subcontracting location or below it (`_child_of` over the parent map). Evidence: `tests/subcontract-location.test.ts`. |

## `stock_move_line.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_onchange_serial_number` | `:12-20` | `shouldAdjustSerialWarning`, `adjustSerialWarningMessage` | **Ported (partial)**: the warning rewrite when no lot name is set at a subcontracting location, keeping the first paragraph. Gaps: the onchange framework, the location reset and the translated advice. Evidence: `tests/subcontract-move-line.test.ts`. |
| `write` | `:22-26` | `shouldSyncSubcontractProductionsOnWrite` | **Ported, verified** for the trigger: a quantity or lot write outside the subcontracting context. Gap: the production sync call. Evidence: `tests/subcontract-move-line.test.ts`. |
| `unlink` | `:28-33` | None | **Gap**: unlinks then synchronizes the subcontract moves; no decision beyond "moves that are subcontract". |
| `create` | `:35-40` | None | **Gap**: pops `auto_pick_move_lines` and synchronizes the created lines' subcontract moves. |

## `stock_move.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_subcontract`, `show_subcontracting_details_visible` fields | `:14-17` | None | **Gap**: storage and a computed boolean; the compute is below. |
| `_compute_show_subcontracting_details_visible` | `:19-31` | `isShowSubcontractingDetailsVisible` | **Ported, verified**: subcontract, move lines, non-zero quantity and a non-cancelled production. `uom.is_zero` is caller-resolved. Evidence: `tests/subcontract-move.test.ts`. |
| `_compute_show_info` | `:33-38` | `computeShowInfo` | **Ported, verified**: a tracked subcontract receipt swaps lot text for the lot many2one. Evidence: `tests/subcontract-move.test.ts`. |
| `_compute_is_quantity_done_editable` | `:40-46` | `computeIsQuantityDoneEditable` | **Ported, verified**: editable unless tracked by lot or serial. Evidence: `tests/subcontract-move.test.ts`. |
| `copy_data` | `:48-55` | `copyLocationId` | **Ported, verified**: a copied subcontract receipt takes the picking source location unless the defaults set one. Evidence: `tests/subcontract-move.test.ts`. |
| `write` | `:57-72` | `planDatePropagation` | **Ported, verified** for the date branch: open subcontract receipts move their open productions to the new date. Gaps: the ORM write and the `create`/`_check_access_if_subcontractor` call. Evidence: `tests/subcontract-move.test.ts`. |
| `create` | `:74-77` | `checkSubcontractorMoveState` | **Ported (partial)**: the portal done-state check is shared with the write; the create loop is a gap. Evidence: `tests/subcontract-move.test.ts`. |
| `action_show_details` | `:79-89` | None | **Out of scope**: an `ir.actions.act_window` dict with view ids and the portal view swap. |
| `action_show_subcontract_details` | `:91-125` | `planSubcontractDetailsAction` | **Ported (partial)**: the context, target, list/form/empty decision and production ids. Gaps: the view ids, the domain, `res_id`, the lot filtering and the portal context flag. Evidence: `tests/subcontract-picking-details.test.ts`. |
| `_action_cancel` | `:127-141` | `planCancelSubcontractProductions` | **Ported, verified**: the ordered production ids of open subcontract receipts, excluding the moves already being processed. Gaps: the production `action_cancel` and the `super()` cancel. Evidence: `tests/subcontract-move.test.ts`. |
| `_action_confirm` | `:143-174` | `shouldConvertToSubcontract`, `pickSubcontractingLocation`, `subcontractConfirmValues` | **Ported (partial)**: the guards (supplier source, not supplier destination, no linked production, a subcontract BoM), the location choice and the move values. Gaps: picking assignment, reservation, the `super()` confirm, the per-picking produce call and the final assign. Evidence: `tests/subcontract-confirm.test.ts`. |
| `_get_subcontract_bom` | `:176-185` | `findSubcontractBom` (criteria) | **Ported (partial)**: the BoM search decisions are in `mrp_bom`'s port; this method only resolves the picking partner and the picking type. Gap: the partner resolution. |
| `_get_subcontract_production` | `:187-188` | None | **Gap**: a recordset filter and traversal; the caller holds the moves. |
| `_prepare_move_split_vals` | `:190-193` | None | **Gap**: a values dict write on split; it only copies the source location. |
| `_prepare_procurement_values` | `:195-199` | None | **Gap**: adds the picking type warehouse for a subcontracted raw production. |
| `_should_bypass_reservation` | `:201-206` | `shouldBypassReservation` | **Ported, verified**: a subcontract move bypasses. Evidence: `tests/subcontract-move.test.ts`. |
| `_get_available_move_lines` | `:208-209` | None | **Gap**: filters the moves before calling `super()`; the caller can filter its list. |
| `_should_count_for_quantity_received` | `:211-213` | `shouldCountForQuantityReceived` | **Ported, verified**: base, subcontract move or subcontract location. Evidence: `tests/subcontract-move.test.ts`. |
| `_check_access_if_subcontractor` | `:215-218` | `checkSubcontractorMoveState` | **Ported, verified**: a portal non-sudo user cannot create or write a done move. Gap: the `AccessError`. Evidence: `tests/subcontract-move.test.ts`. |
| `_is_subcontract_return` | `:220-227` | `isSubcontractReturn` | **Ported, verified**: a non-subcontract return of a subcontract receipt whose destination is the partner location. Evidence: `tests/subcontract-move.test.ts`. |
| `_can_create_lot` | `:229-230` | `canCreateLot` | **Ported, verified**: base or the forced lot many2one context. Evidence: `tests/subcontract-move.test.ts`. |
| `_sync_subcontracting_productions` | `:232-295` | `planUntrackedSync`, `planTrackedSync` | **Ported (partial)**: the untracked quantity comparison and change; the tracked per-lot grouping, quantity reconciliation, missing-lot creation quantities, split quantities and lots, orphan deletion with one lotless production kept, and the assign sets. Gaps: the wizard call, `_split_productions`, the `unlink` and `action_assign`. Evidence: `tests/subcontract-move-sync.test.ts`. |
| `_generate_serial_numbers` | `:297-300` | `generateSerialNumbersContext` | **Ported, verified**: a subcontract move forces the lot many2one. Gap: the super call. Evidence: `tests/subcontract-move.test.ts`. |
| `_get_partner_id` | `:302-307` | `getRawMovePartnerId` | **Ported, verified**: a raw move of a subcontracted MO on the resupply route belongs to the subcontractor. Gaps: `env.ref` of the route and `super()`. Evidence: `tests/subcontract-move.test.ts`. |
| `_get_production_assignation_domain` | `:309-312` | `shouldClearProductionAssignationDomain` | **Ported, verified**: the domain is emptied for a subcontract destination. Evidence: `tests/subcontract-move.test.ts`. |
| `_should_use_production_origin` | `:314-317` | `shouldUseProductionOrigin` | **Ported, verified**: a subcontracted MO keeps the receipt as origin. Evidence: `tests/subcontract-move.test.ts`. |

## `stock_picking.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `show_subcontracting_details_visible` field | `:17-18` | None | **Gap**: a computed boolean; the compute is below. |
| `_compute_show_subcontracting_details_visible` | `:20-23` | `anySubcontractMoveShowsDetails` | **Ported, verified**. Evidence: `tests/subcontract-picking.test.ts`. |
| `_compute_location_dest_id` | `:25-35` | `computeSubcontractLocationDest` | **Ported, verified**: a resupply transfer to the partner's subcontracting location. Evidence: `tests/subcontract-picking.test.ts`. |
| `_compute_show_lots_text` | `:37-41` | `shouldHideLotsText` | **Ported, verified**: tracked subcontract moves hide the lot text. Evidence: `tests/subcontract-picking.test.ts`. |
| `_prepare_return_move_default_values` | `:43-48` | `prepareReturnMoveDefaults` | **Ported, verified**: the subcontractor location for a subcontract receipt and the `is_subcontract` reset. Evidence: `tests/subcontract-picking.test.ts`. |
| `_prepare_return_picking_default_values` | `:50-57` | `prepareReturnPickingDefaults` | **Ported, verified**: the subcontractor location when every move is subcontracted and positive. Evidence: `tests/subcontract-picking.test.ts`. |
| `_action_done` | `:59-72` | `productionMoveDate` | **Ported (partial)**: the production move date, one second before the earliest picking move line. Gaps: `button_mark_done`, the `skip_expired` context and the dates written. Evidence: `tests/subcontract-picking-details.test.ts`. |
| `action_show_subcontract_details` | `:74-107` | `planSubcontractDetailsAction` | **Ported (partial)**: context, target, list/form/empty decision, production ids. Gaps: the view ids, domain and `res_id`. Evidence: `tests/subcontract-picking-details.test.ts`. |
| `_is_subcontract` | `:109-111` | `isSubcontractPicking` | **Ported, verified**: incoming with a subcontract move. Evidence: `tests/subcontract-picking.test.ts`. |
| `_get_subcontract_production` | `:113-114` | None | **Gap**: a recordset delegation to the moves. |
| `_get_warehouse` | `:116-117` | `pickWarehouse` | **Ported, verified**: move, picking type, destination type. Evidence: `tests/subcontract-picking.test.ts`. |
| `_prepare_subcontract_mo_vals` | `:119-149` | `prepareSubcontractMoVals` | **Ported, verified**: every value dict key, the demand fallback and the start date shifted by the BoM produce delay, with the new reference plan. Gaps: the `stock.reference` create and `Command.link`. Evidence: `tests/subcontract-picking.test.ts`. |
| `_get_subcontract_mo_confirmation_ctx` | `:151-155` | `getSubcontractMoConfirmationCtx` | **Ported, verified**: a cancelled backorder avoids raw move procurement. Evidence: `tests/subcontract-picking.test.ts`. |
| `_subcontracted_produce` | `:157-207` | `planSubcontractProduce` | **Ported (partial)**: skip non-positive quantities, group by company in order, split a production with several destinations and abort on a single one. Gaps: the production split and relink, the MO create/confirm/assign, `date_finished` and the finished move destination. Evidence: `tests/subcontract-picking.test.ts`. |

## `stock_quant.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_subcontract` field | `:9` | None | **Gap**: a non-stored searchable boolean. |
| `_search_is_subcontract` | `:11-17` | `searchIsSubcontractQuantDomain` | **Ported, verified**: only `in`, returning the location domain. Gap: the company location resolution. Evidence: `tests/subcontract-quant.test.ts`. |

## `stock_rule.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_push_prepare_move_copy_values` | `:11-14` | `pushPrepareMoveCopyValues` | **Ported, verified**: a pushed copy is not a subcontract receipt. Evidence: `tests/subcontract-rule.test.ts`. |
| `_get_stock_move_values` | `:16-21` | `getStockMovePartnerId` | **Ported, verified**: a move to a subcontracted MO gets the subcontractor when it has no partner. Gaps: the values dict and `super()`. Evidence: `tests/subcontract-rule.test.ts`. |
| `_get_moves_to_assign_domain` | `:23-25` | `filterMovesToAssign` | **Ported, verified** as the `is_subcontract = False` predicate. Gap: the domain object. Evidence: `tests/subcontract-rule.test.ts`. |

## `stock_warehouse.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields | `:10-27` | None | **Gap**: stored many2one/boolean fields with defaults. |
| `create` | `:29-34` | `isGlobalResupplyRouteActive` | **Ported (partial)**: the route stays active only with an active rule. Gap: the ORM create and the route update. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `write` | `:36-44` | None | **Gap**: ORM write orchestration over the two updates below. |
| `get_rules_dict` | `:46-55` | `getSubcontractRouting` | **Ported, verified**: the pull routing stock → subcontracting location. Gaps: the warehouse dict and the `Routing` tuple. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `_update_global_route_resupply_subcontractor` | `:57-64` | `isGlobalResupplyRouteActive` | **Ported, verified** for the active decision. Gaps: the route find/create and the warehouse route link. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `_get_routes_values` | `:66-88` | `getSubcontractRouteValues` | **Ported, verified**: the route create values (sequence 10, selectable flags), the update values and the rules active flag. Gaps: the formatted name and the route record. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `_generate_global_route_rules_values` | `:90-130` | `getSubcontractGlobalRules` | **Ported, verified**: the MTO and resupply pull rule values (make-to-order, manual, routes, locations, picking type, active) and their dependency. Gaps: rule names, route ids and the rule records. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `_get_picking_type_create_values` | `:132-153` | `getSubcontractPickingTypeCreateValues` | **Ported, verified**: the two operation types and the next max sequence. Gaps: translated names and the records. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `_get_sequence_values` | `:155-172` | `getSubcontractSequenceValues`, `subcontractSequencePrefix` | **Ported, verified**: the SBC/RES prefixes with the existing count and padding 5. Gaps: the translated names, the count search and the records. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `_get_picking_type_update_values` | `:174-191` | `getSubcontractPickingTypeUpdateValues` | **Ported, verified**: the inactive subcontracting type, its locations, the resupply locations, the barcode and its active flag. Evidence: `tests/subcontract-warehouse.test.ts`. |
| `_get_subcontracting_location` | `:193-194` | None | **Gap**: returns the company's subcontracting location record. |
| `_get_subcontracting_locations` | `:196-197` | None | **Gap**: `company.subcontracting_location_id.child_internal_location_ids` is `addon-stock`'s `computeChildInternalLocationIds`; the caller resolves it. |
| `_update_resupply_rules` | `:199-222` | `matchesResupplyRule` | **Ported, verified** for the rule predicate (operation type, source or destination in the subcontracting locations). Gaps: the archive/unarchive searches and actions. Evidence: `tests/subcontract-warehouse.test.ts`. |

## `wizard/change_production_qty.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_need_quantity_propagation` | `:11-14` | `needQuantityPropagation` | **Ported, verified**: the base decision is kept unless a destination move is a subcontract receipt. Evidence: `tests/subcontract-misc.test.ts`. |

## `wizard/mrp_production_serial_numbers.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_apply` | `:9-48` | `shouldApplySerialNumbers`, `splitSerialNumbers`, `planSerialLots` | **Ported (partial)**: the custom-path guard, the line parsing, the sorted lot creation skipping existing names, the sequence advance on the next value, and the first-lot/other-lot plan. Gaps: the lot search/create, the production write, the move line create and the picking action. Evidence: `tests/subcontract-misc.test.ts`. |

## `report/mrp_report_bom_structure.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_subcontracting_line` | `:10-21` | `getSubcontractingLine` | **Ported, verified**: the price over the seller/BoM UoM ratio times the BoM quantity, with the level default. Gap: the currency conversion. Evidence: `tests/report-bom-structure.test.ts`. |
| `_get_component_available_qty` | `:23-27` | `computeComponentAvailableQty` | **Ported, verified**: a subcontract BoM adds the subcontractor free quantity. Evidence: `tests/report-bom-structure.test.ts`. |
| `_get_pdf_doc` | `:29-33` | `isPdfDocSubcontract` | **Ported, verified**: any subcontract line. Gap: the doc dict. Evidence: `tests/report-bom-structure.test.ts`. |
| `_get_component_forecast_available_qty` | `:35-39` | `computeComponentForecastAvailableQty` | **Ported, verified**: a subcontract parent adds the subcontractor free quantity. Evidence: `tests/report-bom-structure.test.ts`. |
| `_get_bom_data` | `:41-65` | `shouldComputeSubcontractingData`, `subcontractSellerSource`, `applySubcontractingCost`, `isSubcontractAvailable` | **Ported (partial)**: the compute guard, the seller branch, the cost accumulation and the on-hand availability override. Gaps: the seller info/select, the `_compute_price`, the quantities lookup and the status dicts. Evidence: `tests/report-bom-structure.test.ts`. |
| `_get_component_data` | `:67-84` | `computeSubcontractComponentAvailability` | **Ported (partial)**: the combined free quantity, the missing quantity and the availability state. Gaps: the route/product guards, the status text formatting and the dict writes. Evidence: `tests/report-bom-structure.test.ts`. |
| `_get_bom_array_lines` | `:86-107` | `mergeSubcontractComponentFields`, `appendSubcontractingLine` | **Ported (partial)**: the component merge by name and the subcontract line with its visibility. Gaps: the lines assembly and the translated name. Evidence: `tests/report-bom-structure.test.ts`. |
| `_need_special_rules` | `:109-114` | `needSpecialRules` | **Ported, verified**: a subcontracting parent has special rules. Gap: the product info lookup. Evidence: `tests/report-bom-route.test.ts`. |
| `_find_special_rules` | `:116-130` | `shouldUseSubcontractingRules` | **Ported (partial)**: the decision to replace the rules with the resupply rules found from the subcontractor location. Gaps: `_get_rules_from_location`, `_is_resupply_rules` and the partner location. Evidence: `tests/report-bom-route.test.ts`. |
| `_format_route_info` | `:132-156` | `selectSubcontractRouteInfo` | **Ported (partial)**: the route info dict for a buy rule on a subcontract BoM. Gaps: the seller selection with its quantity fallback and the UoM compute/compare. Evidence: `tests/report-bom-route.test.ts`. |
| `_get_quantities_info` | `:158-178` | `computeSubcontractQuantities` | **Ported (partial)**: the product quantities converted to the BoM UoM, the free clamp and the consumption key. Gaps: the location context and the `product_info` mutation. Evidence: `tests/report-bom-route.test.ts`. |
| `_get_resupply_availability` | `:180-214` | `computeSubcontractResupply` | **Ported, verified** for the arithmetic: unavailable without a component delay, the estimated delay, manufacture delay and lead time with `max(vendor, manufacture)` and `days_to_prepare_mo`. Gaps: `_get_max_component_delay` and the route info mutations. Evidence: `tests/report-bom-route.test.ts`. |

## `report/mrp_report_mo_overview.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_include_pdf_specifics` | `:7-11` | `footerColspan` | **Ported, verified**: one more footer column for a subcontract summary with availabilities. Evidence: `tests/report-mo-overview.test.ts`. |
| `_get_mo_summary` | `:13-17` | `moSummaryIsSubcontract` | **Ported, verified**: the summary is subcontract with a subcontractor. Evidence: `tests/report-mo-overview.test.ts`. |
| `_should_get_component_replenishment` | `:19-23` | `shouldGetComponentReplenishment` | **Ported, verified**: no warehouse replenishment for a subcontracted make-to-stock component. Evidence: `tests/report-mo-overview.test.ts`. |
| `_get_components_data` | `:25-44` | `shouldComputeWarehouseReplenishment`, `componentSummaryUpdate` | **Ported (partial)**: the compute guard and the to-order summary update. Gaps: the replenish data, the lines and the component writes. Evidence: `tests/report-mo-overview.test.ts`. |
| `_format_component_move` | `:46-61` | `formatComponentMoveQuantities`, `shouldCheckComponentReceipt` | **Ported (partial)**: the receipt branch guard and the free/on-hand quantities converted to the move UoM with the free clamp. Gaps: the product location context, `_check_planned_start` and `_get_component_receipt`. Evidence: `tests/report-mo-overview.test.ts`. |
| `_get_location_ids` | `:63-68` | `getSubcontractLocationIds` | **Ported, verified**: the picking location in warehouse context, else the source subtree; base otherwise. Gaps: the search and the use of the ids. Evidence: `tests/report-mo-overview.test.ts`. |

## `controllers/portal.py`

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_portal_counter_values` | `:16-25` | `preparePortalCounterValues` | **Ported, verified**: the production counter is the commercial partner's subcontract receipts. Gap: the base counters. Evidence: `tests/portal.test.ts`. |
| `portal_my_productions` | `:27-78` | `portalProductionFilters`, `portalProductionSortings`, `buildPortalProductionDomain` | **Ported (partial)**: the searchbar maps (filters sorted by key), the sorting orders and the domain with the date period and filter. Gaps: the HTTP route, pager and rendering. Evidence: `tests/portal.test.ts`. |
| `portal_my_production` | `:80-87` | None | **Out of scope**: an HTTP route that checks access and renders a QWeb template. |
| `render_production_backend_view` | `:89-112` | None | **Out of scope**: an HTTP route building the session info and rendering the portal embed. |

## JavaScript

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `BomOverviewTable._hasSubcontractBom` | `components/bom_overview_table/mrp_bom_overview_table.js:10-19` | `hasSubcontractBom` | **Ported, verified**: a subcontract route anywhere in the components. Evidence: `tests/bom-overview.test.ts`. |
| `MoOverview.is_subcontract` | `components/mo_overview/mrp_mo_overview.js:10-12` | `isSubcontractSummary` | **Ported, verified**. Evidence: `tests/bom-overview.test.ts`. |
| `MoOverview.getManufacturingData` | `:5-8` | `showSubcontractorAvailabilities` | **Ported, verified**: the option follows the summary. Gap: the state write. Evidence: `tests/bom-overview.test.ts`. |
| `MoOverview.totalColspan` | `:13-20` | `totalColspan` | **Ported, verified**: one more column when availabilities show on a subcontract overview. Evidence: `tests/bom-overview.test.ts`. |
| `SMLX2ManyField.quantListViewShowOnHandOnly` | `components/stock_move_line_x2_many_field.js:6-10` | `quantListViewShowOnHandOnly` | **Ported, verified**: the subcontracting context shows all quants. Evidence: `tests/bom-overview.test.ts`. |
| `removeServices` | `subcontracting_portal/main.js:19-25` | `servicesToRemove`, `SERVICES_TO_REMOVE` | **Ported, verified**: only registered services are removed. Gap: the registry mutation. Evidence: `tests/bom-overview.test.ts`. |
| Owl components, controllers, views, portal web client | `static/src/**` | None | **Out of scope**: components, registries, services, assets and templates. |

## Gaps

The following behavior is not ported. Each entry is storage-backed, an ORM
write, an HTTP/UI layer, or depends on a recordset this package does not model.

- **Stored and computed fields**: every model field (BoM subcontractors, company
  subcontracting location, partner subcontractor location and computed
  many2many, move `is_subcontract`, picking visibility, production portal
  fields, quant search flag). They are the plain values the helpers take.
- **ORM writes and workflow orchestration**: `mrp.production.write` (wizard,
  assign, receipt sync), `_inverse_move_line_raw_ids`, `stock.move.write`/
  `create` (date propagation writes, access error), `_action_confirm`,
  `_action_cancel`, `stock.move.line.write`/`unlink`/`create`,
  `stock.picking._action_done` (mark done, dates), `_subcontracted_produce`
  (split, MO create/confirm/assign), `_sync_subcontracting_productions`
  (wizard, split, unlink, assign), `stock.warehouse.create`/`write`,
  `_update_resupply_rules` (archive/unarchive), `res.company` location create
  and `ir.default` write, and the `mrp.production.serials` lot create/write.
- **Searches and `_read_group`s**: the BoM find search, partner grouped ids,
  subcontractor BoM count, portal production search and count, resupply rule
  search, subcontract BoM ids of a partner.
- **Reports**: the `_get_report_data` assembly of the BoM structure and MO
  overview reports, the number/date formatting and the PDF rendering.
- **Controllers**: the `/my/productions` routes, access checks, pager and QWeb
  rendering.
- **JavaScript UI**: Owl components, patches, registries, services and the
  portal web client; only the pure getters and helpers above are ported.
- **Out of scope by design**: views, QWeb templates, XML data and demo data,
  security CSV, SCSS, assets, images and translations (`i18n/`).
