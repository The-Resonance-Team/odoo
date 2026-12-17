# Product expiry

## Scope

Odoo 20 `product_expiry` extends stock and product with lot expiration dates,
expiry alerts and the confirmation of expired deliveries. Its model code is in
`addons/product_expiry/models/`: `production_lot.py` (107 lines),
`product_product.py` (59), `stock_move.py` (101), `stock_picking.py` (54),
`stock_move_line.py` (48), `stock_quant.py` (42), `res_config_settings.py`
(27), `stock_rule.py` (17) and `res_groups.py` (13).

This slice adds `packages/addon-product-expiry`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 4 of
`.dependency-cruiser.cjs`, above `addon-product` (tier 2) and `addon-stock`
(tier 3). The package imports `@odoo/addon-stock` for the base
`stock.quant` available-quantity compute and `@odoo/addon-product` for the
product variant identity type. Tests import the package through its root entry
only.

Out of scope: views, data, security, i18n, static assets, report SQL
(`report/report_stock_quantity.py`, `report/stock_forecasted.py`,
`report/stock_traceability.py`), the expiry confirmation wizard
(`wizard/confirm_expiry.py`), and every ORM search, activity scheduling,
write and context injection. Pure functions take those results as plain
values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/product_expiry/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-product-expiry` and unit-tested; it
does not mean the ORM wiring, views, wizard or DML around it are ported.

## Method mapping

### `stock.lot` (`production_lot.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `use_expiration_date` related field | `10-11` | none | **Out of scope**: a related stored field. |
| `expiration_date`, `use_date`, `removal_date`, `alert_date` fields | `12-20` | `computeExpirationDate`, `computeLotDates` | **Ported** for the computes; the field storage and inverse are the ORM's. |
| `_compute_display_name` | `24-39` | `computeLotDisplayName` | **Ported**: the expiry markers of the `formatted_display_name` context; null delegates to the base compute. Evidence: `tests/lot.test.ts`, 4 tests, after `test_compute_display_name` (`tests/test_stock_lot.py:691-710`). |
| `_compute_product_expiry_alert` | `41-48` | `computeProductExpiryAlert` | **Ported**. Evidence: `tests/lot.test.ts`, 2 tests. |
| `_compute_expiration_date` | `50-56` | `computeExpirationDate` | **Ported** for the default date. Gap: the leading `self.expiration_date = False` is an ORM cache assignment; the port keeps an existing date, the guard the following branch is written for. Evidence: `tests/lot.test.ts`, 2 tests, after `test_03_onchange_expiration_date` (`tests/test_stock_lot.py:236-291`). |
| `_compute_dates` | `58-79` | `computeLotDates` | **Ported** for the three date branches (new lot, product change, shifted expiration). Evidence: `tests/lot.test.ts`, 5 tests, after `test_03_onchange_expiration_date`, `test_apply_same_date_on_expiry_fields` (`:565-584`) and `test_no_expiration_wizard_when_tracking_removed` (`:780-808`). |
| `_alert_date_exceeded` | `81-107` | `planAlertDateExceeded` | **Ported** as a plan: the alert lots, the positive internal quants, the activity user fallback and the reminded ids. **Out of scope**: the search, `activity_schedule` and the write. Evidence: `tests/lot.test.ts`, 4 tests, after `test_00_stock_production_lot` (`:33-128`), `test_01_stock_production_lot` (`:130-185`) and `test_02_stock_production_lot` (`:187-234`). |

### `product.product` and `product.template` (`product_product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_quantities_dict` | `11-12` | `computeWithExpirationContext` | **Ported** for the injected `with_expiration` context date. **Out of scope**: the quantity gather itself. |
| `free_qty`, `virtual_available` help | `14-32` | none | **Out of scope**: help strings only. |
| `use_expiration_date`, `expiration_time`, `use_time`, `removal_time`, `alert_time` fields | `38-54` | inputs of the lot computes | **Out of scope**: plain stored fields; they are inputs here. |
| `ProductTemplate.write` | `56-59` | `planTemplateWrite` | **Ported**: clearing the tracking clears `use_expiration_date`. Evidence: `tests/settings.test.ts`, 2 tests, after `test_no_expiration_wizard_when_tracking_removed` (`tests/test_stock_lot.py:780-808`). |

### `res.config.settings` and `res.groups` (`res_config_settings.py`, `res_groups.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `group_expiry_date_on_delivery_slip` field | `res_config_settings.py:10-11` | none | **Out of scope**: an implied-group field. |
| `_onchange_group_lot_on_delivery_slip` | `:13-16` | `computeGroupLotOnDeliverySlipOnchange` | **Ported**. Evidence: `tests/settings.test.ts`, 1 test. |
| `_onchange_group_stock_production_lot` | `:18-22` | `computeGroupStockProductionLotOnchange` | **Ported** after the super onchange, whose result is an input. Evidence: `tests/settings.test.ts`, 1 test. |
| `_onchange_module_product_expiry` | `:24-27` | `computeModuleProductExpiryOnchange` | **Ported**. Evidence: `tests/settings.test.ts`, 1 test. |
| `ResGroups._get_light_group_xmlids` | `res_groups.py:9-13` | `computeLightGroupXmlids` | **Ported**. Evidence: `tests/settings.test.ts`, 1 test. |

### `stock.move.line` (`stock_move_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_expiration_date` | `20-31` | `computeMoveLineExpirationDate` | **Ported**: lot date first, then the create-lots receipt default from the scheduled date or today. Evidence: `tests/stock-move-line.test.ts`, 5 tests, after `test_compute_expiration_date_from_scheduled_date` (`tests/test_stock_lot.py:668-689`) and `test_apply_lot_date_on_sml` (`:520-563`). |
| `_compute_removal_date` | `33-42` | `computeMoveLineRemovalDate` | **Ported**. Evidence: `tests/stock-move-line.test.ts`, 4 tests, after `test_lot_dates_form_update` (`:746-778`). |
| `is_expired`, `use_expiration_date` related fields | `16-18` | none | **Out of scope**: related fields. |
| `_prepare_new_lot_vals` | `44-48` | `computeNewLotVals` | **Ported**. Evidence: `tests/stock-move-line.test.ts`, 1 test. |

### `stock.move` (`stock_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `use_expiration_date` related field | `15-16` | none | **Out of scope**: a related field. |
| `action_generate_lot_line_vals` | `18-34` | `computeGeneratedLotLineVals` | **Ported** for the vals defaults: an existing lot's date, a given date, or scheduled/today plus the expiration time. The base generation (parsing quantities and lot names) is `addon-stock`'s scope and not ported. Evidence: `tests/stock-move.test.ts`, 3 tests, after `test_set_multiple_lot_name_with_expiration_date_05_import_dates` (`tests/test_generate_serial_numbers.py:158-211`) and `..._02_product_dont_use_expiration_date` (`:74-97`). |
| `_generate_serial_move_line_commands` | `36-45` | `computeSerialMoveLineCommands` | **Ported** for the expiration default of creation commands. Evidence: `tests/stock-move.test.ts`, 1 test, after `test_generate_serial_with_expiration` (`:282-305`). |
| `_convert_string_into_field_data` | `47-58` | `computeStringIntoFieldData` | **Ported** for the decision (super result, ignore, expiration date). Gap: `dateutil.parse` is the caller's and its result is an input. Evidence: `tests/stock-move.test.ts`, 4 tests. |
| `_get_formating_options` | `60-91` | `computeFormattingOptions` | **Ported**: the year-first, day-first and month-first guesses and the user language fallback. Gap: `get_lang(env).date_format` is an input. Evidence: `tests/stock-move.test.ts`, 6 tests, after `test_set_multiple_lot_name_with_expiration_date_01` (`:32-72`) and `..._03_adaptive_date_format` (`:99-138`). |
| `_update_reserved_quantity` | `93-96` | `computeExpirationContextDate` | **Ported** as the context-date decision. **Out of scope**: the reservation itself (in `addon-stock`). |
| `_get_available_quantity` | `98-100` | `computeExpirationContextDate` | **Ported** as the same context-date decision. **Out of scope**: the quant gather. |

### `stock.picking` (`stock_picking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_pre_action_done_hook` | `11-19` | `computePreActionDoneHook` | **Ported** as the warn decision (skip after confirmation). Evidence: `tests/stock-picking.test.ts`, 3 tests. |
| `_check_expired_lots` | `21-23` | `computeExpiredPickingIds` | **Ported**. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `_action_generate_expired_wizard` | `25-48` | `buildExpiredWizardAction` | **Ported** as the action dict. **Out of scope**: the view xmlid lookup and opening the action. Evidence: `tests/stock-picking.test.ts`, 1 test, after `test_expiry_wizard_displays_lot_name_when_lot_not_created` (`tests/test_stock_lot.py:837-861`). |
| `_get_expired_move_lines` | `50-54` | `selectExpiredMoveLines` | **Ported**. Evidence: `tests/stock-picking.test.ts`, 2 tests, after `test_05_confirmation_on_delivery` (`:386-491`) and `test_no_expiration_wizard_for_zero_qty_done` (`:863-912`). |

### `stock.quant` (`stock_quant.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `expiration_date`, `removal_date`, `use_expiration_date` related fields | `10-12` | none | **Out of scope**: related fields. |
| `available_quantity` help | `13` | none | **Out of scope**: a help string. |
| `_get_gs1_barcode` | `15-22` | `computeGs1Barcode` | **Ported**: AI 17 expiration and AI 15 best-before, each 'YYMMDD'. Evidence: `tests/stock-quant.test.ts`, 2 tests. |
| `_get_removal_strategy_order` | `24-28` | `computeRemovalStrategyOrder` | **Ported**: FEFO orders by removal date, in date and id. Evidence: `tests/stock-quant.test.ts`, 2 tests, after `test_no_lot` (`tests/test_stock_lot.py:633-666`). |
| `_compute_available_quantity` | `30-36` | `computeAvailableQuantityWithExpiry` | **Ported**: the base compute from `@odoo/addon-stock`, then a reached removal date forces 0. Evidence: `tests/stock-quant.test.ts`, 3 tests. |
| `_set_view_context` | `38-42` | `computeQuantViewContext` | **Ported** as the context values; the view opens in the caller. Evidence: `tests/stock-quant.test.ts`, 2 tests. |

### `stock.rule` (`stock_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_run_scheduler_tasks` | `8-13` | `planSchedulerRun` | **Ported** as the plan (run the lot alert, commit progress with a new cursor). **Out of scope**: the cron cursor and commit. Evidence: `tests/settings.test.ts`, 2 tests. |
| `_get_scheduler_tasks_to_do` | `15-17` | `computeSchedulerTasksToDo` | **Ported**. Evidence: `tests/settings.test.ts`, 2 tests. |

### Wizard, reports and data

| Odoo 20 file | Rewrite entry point | Status |
| --- | --- | --- |
| `wizard/confirm_expiry.py` (descriptive fields, process, process_no_expired) | none | **Out of scope**: a TransientModel, its unlink and `button_validate` calls. |
| `report/report_stock_quantity.py`, `report/stock_forecasted.py`, `report/stock_traceability.py` | none | **Out of scope**: report SQL and report data. |
| `data/product_expiry_data.xml`, views, security, static, i18n | none | **Out of scope**: data, views, assets and translations. |

## Unknown

- The exact Odoo cache outcome of `_compute_expiration_date`'s leading clear is
  not reproduced (see the mapping row); the port keeps the guard's intent.
  No Odoo test pins the cache behavior.
- The `with_expiration` context is consumed by `stock.quant._gather`, which is
  not ported in `addon-stock`; the context date is verified, its effect is not.

## Intentional differences

- Odoo Datetime values are naive UTC 'YYYY-MM-DD HH:MM:SS' strings (or Date
  objects where the surrounding `addon-stock` port uses them); Python
  `timedelta` arithmetic is reproduced on those values.
- Activity user fallbacks and the wizard report strings are English
  constants; Odoo translates them at the call site.
- The ORM searches, read groups, activity scheduling, writes and the wizard are
  not ported: they are side effects with no pure core.
