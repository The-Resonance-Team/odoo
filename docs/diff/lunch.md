# Lunch

## Scope

Odoo 20 `lunch` keeps meals, vendors and orders in `addons/lunch/`. This slice
ports its pure, database-free behavior into `packages/addon-lunch`: two root
entry points, `packages/addon-lunch/index.ts` (models, report and controller)
and `packages/addon-lunch/web.ts` (web client helpers), with `lib/` private and
tests importing only those entry points.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure body is in `addon-lunch` and unit-tested; it does not
mean the ORM wiring, access rules, views, crons, mail or DML around it are
ported. "Ported, verified" is used only where a test asserts the behavior.
Evidence lives in `packages/addon-lunch/tests/`.

`addon-lunch` imports no other addon, so it sits in tier 1 of
`.dependency-cruiser.cjs` (the lowest tier). Odoo's own dependency on `mail`
is not needed by the pure ports: mail delivery and message posting are out of
scope.

## Method mapping

### `lunch.alert` (`models/lunch_alert.py`, 190 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Field defaults: `mode`, `recipients`, `notification_time`, `tz`, weekdays, `active` | `29-53` | `computeAlertDefaults` | **Ported, verified**: defaults test. |
| `_notification_time_range` constraint | `57-60` | `checkAlertNotificationTime` | **Ported, verified**. |
| `_compute_available_today` | `62-68` | `computeAlertAvailableToday` | **Ported, verified**: until is exclusive, weekday must be on. |
| `_search_available_today` | `70-79` | `searchAlertAvailableToday` | **Ported, verified**: only `in`; `NotImplemented` is `null`. |
| `_sync_cron` | `81-109` | `planAlertCronSync` (`planCronSync`, `isAlertCronRequired`, `alertCronName`, `alertCronCode`) | **Ported, verified**: create, active and nextcall tests, including the Odoo tests' New York/Tokyo expectations. |
| `create` | `111-139` | none | **Out of scope**: `ir.cron` and `ir.model.data` creation is DML; the cron values it triggers are `planAlertCronSync`. |
| `write` | `141-145` | `ALERT_CRON_DEPENDS` | **Ported** as the re-sync field list; the write is out of scope. |
| `unlink` | `147-153` | none | **Out of scope**: DML. |
| `_notify_chat` | `155-190` | `planAlertChatNotification`, `buildAlertOrderDomain`, `computeAlertRecipientWeeks` | **Ported, verified**: skip and cron unlink, the inactive error, distinct partner selection and the history window; `message_notify` is out of scope. |

### `lunch.cashmove` (`models/lunch_cashmove.py`, 31 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_display_name` | `21-23` | `computeCashmoveDisplayName` | **Ported, verified**. |
| `get_wallet_balance` | `25-31` | `computeWalletBalance` | **Ported, verified**: report amounts are inputs, the threshold is added when `include_config`. |

### `lunch.cashmove.report` (`report/lunch_cashmove_report.py`, 51 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_display_name` | `20-22` | `computeCashmoveDisplayName` | **Ported**: the report id is always set, so the new-record underscore is unused. |
| `init` (SQL view) | `24-51` | `computeCashmoveReportAmount`, `computeCashmoveReportOrderDescription`, `isCashmoveReportOrder` | **Out of scope** for the view SQL; its row predicates, debit sign and description are **Ported, verified**. |

### `lunch.location` (`models/lunch_location.py`, 13 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Plain stored fields | `11-13` | none | **Out of scope**: no compute, constraint or decision. |

### `lunch.order` (`models/lunch_order.py`, 320 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `state` selection | `35-40` | `LUNCH_ORDER_STATE_SELECTION` | **Ported**: the five labels in declaration order. |
| Defaults (`active`, `state`, `notified`, `quantity`) | `33-44` | `LUNCH_ORDER_DEFAULTS` | **Ported**. |
| `_order = 'id desc'` | `12-13` | `compareOrderOrder` | **Ported**: numeric id only. |
| `_compute_product_images` | `66-70` | `computeOrderProductImages` | **Ported, verified**. |
| `_compute_available_toppings` | `72-77` | `computeAvailableToppings` | **Ported, verified**: the search counts are inputs. |
| `_compute_display_add_button` | `79-93` | `computeDisplayAddButton` | **Ported, verified**. |
| `_compute_display_reorder_button` | `95-100` | `computeDisplayReorderButton` | **Ported, verified**. |
| `_compute_available_on_date` | `102-105` | `computeOrderAvailableOnDate` | **Ported**: it delegates to the supplier flag (`computeSupplierAvailableOnDate`). |
| `_compute_order_deadline_passed` | `107-116` | `computeOrderDeadlinePassed` | **Ported, verified**. |
| `_get_topping_ids` / `_extract_toppings` | `118-141` | `extractToppings`, `convertToppingIds` | **Ported, verified**. |
| `_check_topping_quantity` constraint | `143-159` | `checkToppingQuantities` | **Ported, verified**: returns the first failing message. |
| `create` | `161-178` | `decideOrderCreate` | **Ported, verified** per value (merge into a matching new line or create); the batch loop and `super().create` are out of scope. |
| `write` | `180-211` | `planOrderWrite` | **Ported, verified**: merge fields, self-exclusion and sent-line targets. The `invalidate_model` cache call is out of scope. |
| `_find_matching_lines` | `213-226` | `findMatchingLines` | **Ported, verified**. |
| `_compute_total_price` | `228-231` | `computeOrderTotalPrice` | **Ported, verified**. |
| `_compute_display_toppings` | `233-237` | `computeDisplayToppings` | **Ported, verified**. |
| `update_quantity` | `239-246` | `planUpdateQuantity`, `checkWallet` | **Ported, verified**: the per-line plan; the recursive wallet raise is the caller's. |
| `add_to_cart` | `248-254` | none | **Out of scope**: a wizard shim returning `True`. |
| `_check_wallet` | `256-260` | `checkWallet` | **Ported, verified**: the message with its typographic apostrophe. |
| `action_order` | `262-271` | `planOrderAction` | **Ported, verified**: vendor guard first, then product, then the state. |
| `action_reorder` | `273-282` | `checkReorder` | **Ported**: the availability guard; copy and the window action are out of scope. |
| `action_confirm` / `_cancel` / `_reset` / `_send` | `284-294` | `stateAfterAction` | **Ported, verified** as the state mapping. |
| `action_notify` | `296-320` | `planOrderNotify` | **Ported, verified**: notified filtering, one notification per user, (company, lang) cache; `message_notify` is out of scope. |

### `lunch.product` (`models/lunch_product.py`, 120 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = 'name'` | `14` | `compareProductOrder` | **Ported**: code-unit order, not the database collation. |
| `_compute_product_image` | `40-43` | `computeProductImage` | **Ported, verified**. |
| `_compute_is_new` | `45-52` | `computeIsNew` | **Ported, verified**. |
| `_compute_is_favorite` | `54-58` | `computeIsFavorite` | **Ported, verified**. |
| `_compute_last_order_date` | `60-73` | `computeLastOrderDates` | **Ported, verified**: per product, latest order date of the user. |
| `_compute_is_available_at` | `75-80` | none | **Ported** as always false by omission: the field exists only to search. |
| `_search_is_available_at` | `82-85` | `searchIsAvailableAt` | **Ported, verified**: only `in`. |
| `_sync_active_from_related` | `87-90` | `planSyncActiveFromRelated` | **Ported, verified**. |
| `_check_active_categories` | `92-96` | `checkActiveCategories` | **Ported, verified**. |
| `_check_active_suppliers` | `98-102` | `checkActiveSuppliers` | **Ported, verified**. |
| `_inverse_is_favorite` / `write` | `104-120` | `favoriteCommands` | **Ported**: the (4, id)/(3, id) commands; the write itself is out of scope. |

### `lunch.product.category` (`models/lunch_product_category.py`, 43 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_image` | `13-16` | none | **Out of scope**: reads a bundled binary file. |
| `_compute_product_count` | `25-29` | `computeProductCount` | **Ported, verified**: read-group rows are inputs, missing categories default to 0. |
| `_sync_active_products` | `31-35` | `planSyncActiveProducts` | **Ported, verified**. |
| `action_archive` / `action_unarchive` | `37-43` | `planSyncActiveProducts` | **Out of scope** for the DML; the sync decision is ported. |

### `lunch.supplier` (`models/lunch_supplier.py`, 365 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Field defaults: `send_by`, `automatic_email_time`, weekdays, topping labels/quantities, `delivery`, `tz`, `active` | `45-93` | `computeSupplierDefaults` | **Ported, verified**. |
| `_automatic_email_time_range` constraint | `98-101` | `checkAutomaticEmailTime` | **Ported, verified**. |
| `_compute_display_name` | `103-109` | `computeSupplierDisplayName` | **Ported, verified**. |
| `_sync_cron` | `111-132` | `planSupplierCronSync` (`planCronSync`, `supplierCronName`, `supplierCronCode`) | **Ported, verified**: create, active and nextcall tests. |
| `create` | `134-167` | `applyToppingCategories` | **Out of scope** for the cron/model-data creation; the topping category fixup is **Ported, verified**. |
| `write` | `169-196` | `applyToppingCategories`, `planSupplierProductActivation`, `planCancelFutureDays`, `SUPPLIER_CRON_DEPENDS` | **Ported, verified** for the topping fixup, activation and weekday cancellation; the write is out of scope. |
| `unlink` | `198-204` | none | **Out of scope**: DML. |
| `_cancel_future_days` | `206-212` | `planCancelFutureDays` | **Ported, verified**. |
| `_get_current_orders` | `214-225` | `selectCurrentOrders` | **Ported, verified**: available suppliers, state, today, user/product order with NULLs last. |
| `_send_auto_email` | `227-276` | `checkSendAutoEmail`, `summarizeOrdersForEmail` | **Ported, verified** for the guards and the template values (order header, lines per site, distinct sites); mail rendering and the order state write are out of scope. |
| `_compute_available_today` | `278-284` | `computeSupplierAvailableToday` | **Ported, verified**: now is read in the supplier timezone. |
| `_available_on_date` | `286-291` | `computeSupplierAvailableOnDate` | **Ported, verified**: end date exclusive, weekday flag. |
| `_compute_order_deadline_passed` | `293-303` | `computeSupplierOrderDeadlinePassed` | **Ported, verified**. |
| `_search_available_today` | `305-316` | `searchSupplierAvailableToday` | **Ported, verified**: the exact domain of `test_search_available_today`. |
| `_compute_buttons` | `318-333` | `computeSupplierButtons` | **Ported, verified**: grouped counts are inputs. |
| `action_send_orders` | `335-351` | `planSendOrders` | **Ported, verified** for the supplier split and orders to send; the notification action is out of scope. |
| `action_confirm_orders` | `353-365` | `selectCurrentOrders` with state `sent` | **Ported**: the same selection used by the confirm action. |

### `lunch.topping` (`models/lunch_topping.py`, 26 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_display_name` | `20-26` | `computeToppingDisplayName` | **Ported, verified**: name and currency-formatted price. |

### `res.company`, `res.config.settings`, `res.groups`, `res.users`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `lunch_minimum_threshold` | `res_company.py:10` | `computeWalletBalance` threshold input | **Ported** as an input; the stored field is out of scope. |
| `lunch_notify_message` default | `res_company.py:11-13` | `LUNCH_NOTIFY_MESSAGE_DEFAULT` | **Ported** as the default value; storage and translation are out of scope. |
| Related settings fields | `res_config_settings.py:10-12` | `LUNCH_SETTINGS_RELATED_FIELDS` | **Ported** as the field list. |
| `_get_light_group_xmlids` | `res_groups.py:9-13` | `LUNCH_LIGHT_GROUP_XMLIDS` | **Ported** as the appended xmlid. |
| User lunch fields | `res_users.py:9-10` | `LUNCH_USER_FIELDS` | **Ported** as the field list. |

### Lunch controller (`controllers/main.py`, 162 lines)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `infos` | `12-50` | `buildOrderLinePayload`, `computeOrderTotals`, `sortOrderLinesByDate`, `computeLowestState` | **Ported, verified** for the line payload and subtotals; http routing and context updates are out of scope. |
| `trash` | `52-62` | `filterTrashLines` | **Ported, verified** for the selection; cancel and unlink are out of scope. |
| `pay` | `64-77` | `planPay` | **Ported, verified**: `True` whenever current lines exist, plus the `new` ids. |
| `payment_message` | `79-81` | none | **Out of scope**: QWeb rendering. |
| `set_user_location` | `83-91` | `checkUserImpersonation` | **Out of scope** for the write; the access check is ported. |
| `get_user_location` | `93-105` | `resolveUserLocation` | **Ported, verified**. |
| `_make_infos` | `107-142` | `buildLunchUserInfos`, `buildAlertDomain`, `computeDashboardLocation` | **Ported, verified**. |
| `_check_user_impersonification` | `144-146` | `checkUserImpersonation` | **Ported, verified**. |
| `_get_current_lines` | `148-151` | `filterCurrentLines` | **Ported, verified**. |
| `_get_state` | `153-162` | `computeLowestState` | **Ported, verified**. |

### Lunch web client (`static/src`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `LunchCurrency.amount` | `components/lunch_dashboard.js` | `computeCurrencyAmount` | **Ported, verified** (`web.ts`). |
| `LunchOrderLine.canAdd` / `canEdit` / `badgeClass` / `hasToppings` | `components/lunch_dashboard.js` | `computeLineCanAdd`, `computeLineCanEdit`, `computeLineBadgeClass`, `computeLineHasToppings` | **Ported, verified**. |
| `LunchDashboard.hasLines` / `canOrder` / `location` | `components/lunch_dashboard.js` | `computeDashboardHasLines`, `computeDashboardCanOrder`, `computeDashboardLocationName` | **Ported, verified**. |
| `LunchSearchModel.updateDate` weekday key | `views/search_model.js` | `computeSearchDateFilterKey`, `SEARCH_DATE_FILTER_KEYS` | **Ported, verified**. |
| `LunchSearchModel.exportState` / `_importState` | `views/search_model.js` | `mergeLunchSearchState` | **Ported, verified**. |
| `LunchSearchModel._getDomain` | `views/search_model.js` | `buildLunchSearchDomain` | **Ported, verified**. |
| `LunchRendererMixin.openOrderLine` | `mixins/lunch_renderer_mixin.js` | `buildOrderLineAction` | **Ported, verified**: context defaults and optional `res_id`. |
| `LunchKanbanRenderer.getGroupsOrRecords` | `views/kanban.js` | `filterKanbanGroupsOrRecords` | **Ported, verified**. |
| `LunchListRenderer.setup` record reset | `views/list.js` | `filterListRecords` | **Ported, verified**. |
| `lunchIsFavoriteField.extractProps` | `components/lunch_is_favorite_field.js` | `computeFavoriteFieldReadonly` | **Ported, verified**. |

### Not ported

- Views, QWeb templates, SCSS, assets, tours (`static/tests/tours/order_lunch.js`,
  `tests/test_ui.py`), security groups and access rules, data and demo files,
  mail templates, translations and the manifest.
- All stored fields, tables, the SQL report view, crons and mail sending.

## Gaps

- Storage and ORM: no models, tables, views, access rules, crons or mail. Every
  "Out of scope" row above stays with the Odoo runtime.
- Timezones are read through `Intl`. Ambiguous or nonexistent wall-clock times
  at a DST transition resolve like `zoneinfo` with `fold=0` only for the
  two-pass offset lookup; exact fold behavior is not reproduced.
- `fields.Date.context_today` depends on the user's timezone in Odoo; the
  ports take `today` explicitly so the caller decides the timezone.
- `lunch.supplier._compute_order_deadline_passed` reassigns `now` inside its
  loop, leaking one supplier's timezone into the next. The port computes each
  supplier from the given `now` and does not reproduce that quirk.
- `planOrderWrite` records direct quantity increments; `update_quantity` can
  itself deactivate further lines and raise on the wallet, which is not
  simulated.
- `decideOrderCreate` decides one values dict at a time; re-matching lines
  created earlier in the same `create` batch needs the batch loop, which is
  out of scope.
- Many2many conversion supports commands 6, 5, 4 and 3. Odoo also supports
  create (0), update (1) and delete (2) commands, which the lunch forms do not
  use for toppings.
- `_extract_toppings` keeps Odoo's quirk: the requested list is compared to the
  sorted recordset union, so an unsorted request never matches.
- `formatCurrency` has no language grouping or decimal separator; it keeps the
  non-breaking space before the symbol and HALF-EVEN rounding. `floatRepr`
  uses `toFixed`, whose tie behavior can differ from CPython's `%f` on exact
  binary ties.
- `compareProductOrder` compares code units; PostgreSQL collation may order
  names differently.
- `checkActiveCategories` / `checkActiveSuppliers` list each related record
  once, in input order; Odoo's recordset order is by id.
- `resolveUserLocation` picks the first allowed location of the input list;
  Odoo's unordered `search(..., limit=1)` returns an arbitrary row.
- `computeLowestState` ignores unknown states; Odoo's dict lookup would raise.
- `LunchDashboard.location` returns `null` where the JS getter returns
  `undefined` or `false`.
- The email summary and the cron plans return plain values; template rendering,
  mail sending and cron writes are the caller's.
