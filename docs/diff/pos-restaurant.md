# POS restaurant

Pure ports of Odoo 20's `pos_restaurant` addon live in
`packages/addon-pos-restaurant` (implementation in `lib/`, exported from
`@odoo/addon-pos-restaurant`). Odoo references are to the pinned `odoo-old`
20.0 checkout at commit `67611077d3ee`.

"Ported, verified" means this package's unit tests assert the behavior derived
from the cited source; it is not a differential claim against a running Odoo.
Storage-backed models, controllers, views, assets, QWeb and translations stay
with the caller and are listed as gaps.

## Scope

- `models/*.py`: pure computes, field lists, load domains, defaults, guards,
  cycle checks, image validation and floor-plan structure.
- `receipt/pos_order_receipt.py`: the restaurant common data and order-label
  decision of preparation receipts.
- `static/src/app`: floor-plan geometry, border hit-testing, colors,
  textures, history, elements and snapping; order, course, table, store,
  split-bill and device-synchronisation decisions; preparation printer data.
- Odoo's own tests: the JS unit tests under `static/tests/unit` and the Python
  assertions that check pure behavior are mirrored in this package's tests.

## Method mapping

### Python models

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos.category._load_pos_data_fields` | `models/pos_category.py:10-11` | `POS_CATEGORY_LOAD_FIELDS` | **Ported, verified**: `tests/pos-data.test.ts`. The ORM merge with the base list is the caller's (`extendLoadFields`). |
| `pos.config._get_forbidden_change_fields` | `models/pos_config.py:17-21` | `forbiddenChangeFields` | **Ported, verified**: `tests/pos-config.test.ts`. |
| `pos.config.create` (iface_printbill default) | `models/pos_config.py:23-33` | `shouldDefaultIfacePrintbill` | **Ported, verified**: `tests/pos-config.test.ts`. Creating the config is a gap. |
| `pos.config.write` (floor clearing) | `models/pos_config.py:35-42` | `shouldClearFloorIds` | **Ported, verified**: `tests/pos-config.test.ts`. The `(5, 0, 0)` command is the caller's. |
| `pos.config._setup_default_floor` (values) | `models/pos_config.py:44-56` | `defaultFloorValues`, `defaultTableValues`, `DEFAULT_FLOOR_PLAN_TABLE_LAYOUT` | **Ported, verified**: `tests/pos-config.test.ts` for the data. The creates and the `(4, id)` link command are a gap. |
| `pos.config._compute_floor_plan` | `models/pos_config.py:175-193` | `computeFloorPlan` | **Ported, verified**: `tests/pos-config.test.ts`. |
| `pos.config._split_layout_server_data` | `models/pos_config.py:330-335` | `splitLayoutServerData` | **Ported, verified**: `tests/pos-config.test.ts`. |
| `pos.config.save_floor_plan` and `_save_floor_plan_floor/table` | `models/pos_config.py:208-328` | `splitLayoutServerData` (layout split only) | **Gap** for the rest: attachment validation/duplication, floor/table create/write, deactivation, notification. |
| `pos.config.get_floor_plan` | `models/pos_config.py:195-206` | none | **Gap** (record read payload). |
| `pos.config.load_onboarding_bar/restaurant_scenario` and demo loaders | `models/pos_config.py:58-173` | none | **Gap** (data loading, XML conversion, demo data). |
| `pos.course._default_sequence` | `models/pos_course.py:10-11` | `nextCourseSequence` | **Ported, verified**: `tests/pos-config.test.ts`. |
| `pos.course._load_pos_data_domain` | `models/pos_course.py:23-27` | `courseCategoryFilter` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `pos.course._load_pos_data_fields` | `models/pos_course.py:29-30` | `POS_COURSE_LOAD_FIELDS` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `pos.course` unique name constraint | `models/pos_course.py:17-20` | none | **Gap** (database constraint). |
| `pos.order.line._load_pos_data_fields` | `models/pos_order_line.py:11-13` | `POS_ORDER_LINE_LOAD_FIELDS` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `pos.order._compute_duration` | `models/pos_order.py:14-30` | `computeOrderDuration` | **Ported, verified**: `tests/pos-order.test.ts`. `fields.Datetime.now` is the `now` argument. |
| `pos.order._get_open_order` (domain) | `models/pos_order.py:32-47` | `openOrderSearchDomain` | **Ported, verified**: `tests/pos-models.test.ts`. The `UPDATE` lock and the search are a gap. |
| `pos.order.read_pos_data` | `models/pos_order.py:49-52` | none | **Gap** (course record read). |
| `pos.preset._load_pos_data_fields` | `models/pos_preset.py:11-12` | `POS_PRESET_LOAD_FIELDS` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `pos.preset._unlink_except_master_presets` | `models/pos_preset.py:15-22` | `presetUnlinkBlocked`, `MASTER_PRESET_REFS` | **Ported, verified**: `tests/pos-models.test.ts`. The `UserError` is the caller's. |
| `restaurant.floor._load_pos_data_domain` | `models/pos_restaurant.py:39-41` | `restaurantFloorLoadDomain` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `restaurant.floor._load_pos_data_fields` | `models/pos_restaurant.py:43-44` | `RESTAURANT_FLOOR_LOAD_FIELDS` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `restaurant.floor._unlink_except_active_pos_session` | `models/pos_restaurant.py:47-56` | `unlinkBlockedByOpenSession` | **Ported, verified** (condition): `tests/pos-models.test.ts`. The error message is a gap. |
| `restaurant.floor.write` | `models/pos_restaurant.py:58-70` | `floorWriteBlockedByOpenSession` | **Ported, verified**: `tests/pos-config.test.ts`. |
| `restaurant.floor.deactivate_floor` | `models/pos_restaurant.py:72-81` | `hasDraftOrders` | **Ported, verified** (draft guard): `tests/pos-models.test.ts`. Deactivating tables/floor is a gap. |
| `restaurant.floor.add_floor_plan_image` | `models/pos_restaurant.py:83-104` | `FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES`, `checkFloorPlanImageMimetype`, `floorPlanImageError`, `floorPlanImageName`, `floorPlanImageDomain` | **Ported, verified**: `tests/pos-config.test.ts`. Checksum, attachment create and image URL are gaps. |
| `restaurant.floor._gc_embeddings` | `models/pos_restaurant.py:106-116` | `floorPlanImageGcCutoff` | **Ported, verified** (cutoff): `tests/pos-config.test.ts`. The search/unlink is a gap. |
| `restaurant.table._compute_display_name` | `models/pos_restaurant.py:133-135` | `computeDisplayName` | **Ported, verified**: `tests/restaurant-table.test.ts`. |
| `restaurant.table._load_pos_data_domain` | `models/pos_restaurant.py:138-140` | `restaurantTableLoadDomain` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `restaurant.table._load_pos_data_fields` | `models/pos_restaurant.py:142-143` | `RESTAURANT_TABLE_LOAD_FIELDS` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `restaurant.table.are_orders_still_in_draft` | `models/pos_restaurant.py:145-152` | `hasDraftOrders` | **Ported, verified**: `tests/pos-models.test.ts`. The search count is a gap. |
| `restaurant.table._unlink_except_active_pos_session` | `models/pos_restaurant.py:154-160` | `unlinkBlockedByOpenSession` | **Ported, verified** (condition): `tests/pos-models.test.ts`. |
| `restaurant.table.set_parent_id` | `models/pos_restaurant.py:162-175` | `nextParentId`, `wouldCreateCycle` | **Ported, verified**: `tests/restaurant-table.test.ts`, `tests/pos-models.test.ts`. The config read payload is a gap. |
| `pos.session._load_pos_data_models` | `models/pos_session.py:11-16` | `posSessionModels`, `RESTAURANT_POS_SESSION_MODELS` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `product.template.default_get` | `models/product_template.py:10-18` | `isStorableDefault` | **Ported, verified**: `tests/pos-models.test.ts`. The context/session browse is the caller's. |
| `res.config.settings` related fields | `models/res_config_settings.py:9-12` | none | **Out of scope**: storage fields only. |
| `restaurant.order.course.create` | `models/restaurant_order_course.py:22-26` | `firedDateOnCreate` | **Ported, verified**: `tests/pos-models.test.ts`. The create is a gap. |
| `restaurant.order.course.write` | `models/restaurant_order_course.py:28-31` | `firedDateOnWrite` | **Ported, verified**: `tests/pos-models.test.ts`. |
| `restaurant.order.course._load_pos_data_domain` | `models/restaurant_order_course.py:34-35` | `orderCourseLoadDomain` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `restaurant.order.course._load_pos_data_dependencies` | `models/restaurant_order_course.py:38-39` | `RESTAURANT_ORDER_COURSE_LOAD_DEPENDENCIES` | **Ported, verified**: `tests/pos-data.test.ts`. |
| `restaurant.order.course._load_pos_data_fields` | `models/restaurant_order_course.py:42-43` | `RESTAURANT_ORDER_COURSE_LOAD_FIELDS` | **Ported, verified**: `tests/pos-data.test.ts`. |

### Python receipt

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos.order.receipt._set_pos_restaurant_receipt_common_data` | `receipt/pos_order_receipt.py:24-27` | `setRestaurantReceiptCommonData`, `preparationExtraData` | **Ported, verified**: `tests/printer.test.ts`. |
| `pos.order.receipt._generate_preparation_receipt_data` (restaurant part) | `receipt/pos_order_receipt.py:14-22` | `preparePreparationReceipts` | **Ported, verified**: `tests/printer.test.ts`. |
| `pos.order.receipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:9-12` | `setRestaurantReceiptCommonData` | **Ported** for the common data; the receipt templates are a gap. |
| `grouped_data` course grouping | `point_of_sale/receipt/pos_order_receipt.py:345-357` (asserted by `tests/test_order_receipt.py:76-82`) | none | **Out of scope** of this addon: the grouping is built by `point_of_sale`; `pos_restaurant` only supplies course names through the order line data. |

### JavaScript app models

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosOrder.amountPerGuest` | `app/models/pos_order.js:42-47` | `amountPerGuest` | **Ported, verified**: `tests/pos-order.test.ts` (the 148.75 figure of `pos_order.test.js`). |
| `PosOrder.setCustomerCount` | `app/models/pos_order.js:23-25` | `clampCustomerCount` | **Ported, verified**: `tests/pos-order.test.ts`. |
| `PosOrder.isEmptyOrder` | `app/models/pos_order.js:29-34` | `isEmptyOrder` | **Ported, verified**: `tests/pos-order.test.ts`. |
| `PosOrder.isBooked` | `app/models/pos_order.js:35-41` | `isBooked` | **Ported, verified**: `tests/pos-order.test.ts`. |
| `PosOrder.getName` | `app/models/pos_order.js:51-72` | `restaurantOrderName` | **Ported, verified**: `tests/pos-order.test.ts` (mirrors "T 1 - 1001" and "T 1 & 3 - 1001" of `pos_order.test.js`). The base name fallback is the caller's. |
| `PosOrder.setPartner` (floating name) | `app/models/pos_order.js:87-95` | `floatingOrderNameAfterPartner` | **Ported, verified**: `tests/pos-order.test.ts`. |
| `PosOrder.removeOrderline` (course cleanup) | `app/models/pos_order.js:96-103` | `courseIsEmpty` | **Ported, verified** (decision): `tests/pos-course.test.ts`. Deleting the course is a gap. |
| `PosOrder.cleanCourses` | `app/models/pos_order.js:104-140` | `cleanCourses` | **Ported, verified**: `tests/pos-order.test.ts` (mirrors the four `cleanCourses` tests of `pos_order.test.js`). |
| `PosOrder.courses` getter | `app/models/pos_order.js:141-160` | `sortCourses` | **Ported, verified**: `tests/pos-order.test.ts`. |
| `PosOrder.isTippedAfterPayment` | `app/models/pos_order.js:161-170` | `isTippedAfterPayment` | **Ported, verified**: `tests/pos-order.test.ts`. |
| `PosOrder.hasCourses`, `getFirstCourse`, `getLastCourse` | `app/models/pos_order.js:171-179` | none | **Out of scope**: one-line length/index accessors; `ensureCourseSelection` covers the selection logic. |
| `PosOrder.ensureCourseSelection` | `app/models/pos_order.js:180-187` | `ensureCourseSelection` | **Ported, verified**: `tests/pos-course.test.ts`. |
| `PosOrder.selectCourse`, `deselectCourse`, `getSelectedCourse` | `app/models/pos_order.js:188-204` | `selectedCourse`, `courseIsSelected` | **Ported, verified**: `tests/pos-course.test.ts`. Storing the uuid in uiState is a gap. |
| `PosOrder.getNextCourseIndex` | `app/models/pos_order.js:205-212` | `nextCourseIndex` | **Ported, verified**: `tests/pos-order.test.ts` (mirrors `getNextCourseIndex`). |
| `PosOrder.isDirectSaleCandidate/isDirectSale/isFilledDirectSale` | `app/models/pos_order.js:73-86` | `isDirectSaleCandidate`, `isDirectSale`, `isFilledDirectSale` | **Ported, verified**: `tests/pos-order.test.ts`. |
| `PosOrder.initState`, `setup`, `getCustomerCount`, `getTable`, `setBooked` | `app/models/pos_order.js:6-28,48-50` | none | **Gap/Out of scope**: record and uiState mutation; `clampCustomerCount` covers the count rule. |
| `PosOrderline.canBeMergedWith` (course part) | `app/models/pos_order_line.js:21-32` | `canMergeOnCourse` | **Ported, verified**: `tests/pos-course.test.ts`. The base merge check is the caller's. |
| `PosOrderline.getCourse` | `app/models/pos_order_line.js:36-41` | `courseInfo` | **Ported, verified**: `tests/pos-course.test.ts`. |
| `PosOrderline.setup/clone/getDisplayClasses/isGlobalDiscountApplicable` | `app/models/pos_order_line.js:5-20,33-35` | none | **Gap/Out of scope**: record state and UI classes. |
| `PosConfig.isShareable` | `app/models/pos_config.js:5-7` | `isConfigShareable` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `RestaurantOrderCourse.isSelected/isEmpty/isReadyToFire` | `app/models/restaurant_order_course.js:7-18` | `courseIsSelected`, `courseIsEmpty`, `courseIsReadyToFire` | **Ported, verified**: `tests/pos-course.test.ts` (mirrors `restaurant_order_course.test.js`). |
| `RestaurantTable.isParent` | `app/models/restaurant_table.js:19-21` | `tableIsParent` | **Ported, verified**: `tests/restaurant-table.test.ts` (mirrors `restaurant_table.test.js`). |
| `RestaurantTable.getParent/rootTable` | `app/models/restaurant_table.js:22-24,45-51` | `rootTableId`, `rootTableForUi` | **Ported, verified**: `tests/restaurant-table.test.ts`, `tests/pos-store.test.ts`. |
| `RestaurantTable.getName` | `app/models/restaurant_table.js:39-41` | `tableName` | **Ported, verified**: `tests/restaurant-table.test.ts`. |
| `RestaurantTable.orderDuration` | `app/models/restaurant_table.js:52-83` | `tableOrderDuration` | **Ported, verified**: `tests/pos-order.test.ts`. Luxon dates are millisecond timestamps and the translations are plain formats. |
| `RestaurantTable.setParent` | `app/models/restaurant_table.js:84-89` | `nextParentId` | **Ported, verified**: `tests/restaurant-table.test.ts`. |
| `RestaurantTable.getOrders/getOrder/children` and back-links | `app/models/restaurant_table.js:25-38,42-44` | none | **Gap**: model back-link queries. |
| `DataServiceOptions.databaseTable/cascadeDeleteModels/dynamicModels` | `app/models/data_service_options.js:4-19` | none | **Gap**: IndexedDB storage configuration. |
| `DevicesSynchronisation.processDynamicRecords` (merge part) | `app/utils/devices_synchronisation.js:5-60` | `groupOpenOrdersByTable`, `shouldMergeTableOrders`, `buildTableMergePlan` | **Ported, verified** (plan): `tests/devices-sync.test.ts`. Moving lines, deleting and reselecting orders are gaps. |
| `GeneratePrinterData.commonExtraData` | `app/utils/printer/generate_printer_data.js:8-16` | `preparationExtraData` | **Ported, verified**: `tests/printer.test.ts`. |
| `GeneratePrinterData.generatePreparationData` (order label) | `app/utils/printer/generate_printer_data.js:17-26` | `preparePreparationReceipts` | **Ported, verified**: `tests/printer.test.ts`. |
| `OrderPaymentValidation.validateOrder/afterOrderValidation` | `app/utils/order_payment_validation.js:5-15` | `shouldAskGuestCount`, `nextParentId` | **Ported, verified** for the decisions: `tests/pos-store.test.ts`, `tests/restaurant-table.test.ts`. The validation flow and the parent unlink write are gaps. |

### JavaScript floor plan

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `utils.toRad/toDeg/normDeg` | `floor_plan/utils/utils.js:25-33` | `toRad`, `toDeg`, `normDeg` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. |
| `utils.getEventCoords` | `floor_plan/utils/utils.js:3-8` | `eventCoords` | **Ported, verified**: `tests/floor-plan-utils.test.ts`. |
| `utils.removeNullishAndDefault` | `floor_plan/utils/utils.js:35-46` | `removeNullishAndDefault` | **Ported, verified**: `tests/floor-plan-utils.test.ts`. |
| `utils.transparencyToOpacity/opacityToTransparency` | `floor_plan/utils/utils.js:48-62` | `transparencyToOpacity`, `opacityToTransparency` | **Ported, verified**: `tests/floor-plan-utils.test.ts`. |
| `utils.applyDefaults` | `floor_plan/utils/utils.js:95-102` | `applyDefaults` | **Ported, verified**: `tests/floor-plan-utils.test.ts`. |
| `utils.loadImage/convertObjectUrlToDataUrl/blobToDataUrl/setElementTransform` | `floor_plan/utils/utils.js:10-23,64-93` | none | **Gap**: DOM, image and FileReader. |
| `Matrix2D` | `floor_plan/utils/bounds_calculator.js:10-67` | `Matrix2D` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. |
| `calculateBoundsFromTransform` | `floor_plan/utils/bounds_calculator.js:75-194` | `calculateBoundsFromTransform` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. The reuse of `outBounds` is kept. |
| `colors.getColors/getColorRGBA/getColorInfo` and the parsers | `floor_plan/utils/colors.js:1-115` | `getColors`, `getColorRGBA`, `getColorInfo`, `getColorSet` | **Ported, verified**: `tests/colors.test.ts`. The caches are kept; the contrast cache is keyed by the raw value like the source. |
| `FLOOR_TEXTURE/isFloorTextureId/getFloorTextureCss` | `floor_plan/utils/floor_texture.js:1-43` | `FLOOR_TEXTURE`, `isFloorTextureId`, `getFloorTextureCss` | **Ported, verified**: `tests/floor-texture.test.ts`. |
| `History` | `floor_plan/utils/history.js:1-49` | `History` | **Ported, verified**: `tests/history.test.ts`. |
| `isPointInsideShape` | `floor_plan_editor/utils/border_detection.js:12-54` | `isPointInsideShape` | **Ported, verified**: `tests/border-detection.test.ts`. |
| `isClickOnBorder` | `floor_plan_editor/utils/border_detection.js:66-154` | `isClickOnBorder` | **Ported, verified**: `tests/border-detection.test.ts`. |
| `transformPointToLocal` | `floor_plan_editor/utils/border_detection.js:167-187` | `transformPointToLocal` | **Ported, verified**: `tests/border-detection.test.ts`. |
| `distanceToBorder` | `floor_plan_editor/utils/border_detection.js:197-241` | `distanceToBorder` | **Ported, verified**: `tests/border-detection.test.ts`. |
| `Snapping.findAllSnaps` | `floor_plan_editor/utils/snapping.js:17-137` | `findSnaps` | **Ported, verified**: `tests/snapping.test.ts`. Visibility filtering and the store are the caller's. |
| `Snapping.isElementVisible` | `floor_plan_editor/utils/snapping.js:184-204` | `isElementVisible` | **Ported, verified**: `tests/snapping.test.ts`. |
| `Snapping.drawGuides/clearGuides` | `floor_plan_editor/utils/snapping.js:139-182` | none | **Gap**: SVG DOM. |
| `calculatePositionWithFixedTopLeft` | `floor_plan_editor/utils/text.js:69-105` | `calculatePositionWithFixedTopLeft` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. |
| `measureText/computeTextElementSize/setTextCaretToEnd` | `floor_plan_editor/utils/text.js:3-67` | none | **Gap**: DOM measuring and selection. The constants are recorded in `DECOR_DEFAULTS.fontSize`. |
| `constrainPositionToCanvas` | `floor_plan_editor/operations/move.js:259-282` | `constrainPositionToCanvas` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. Canvas dimensions replace the DOM element. |
| `expandBoard` | `floor_plan_editor/operations/move.js:284-302` | `expandBoardSize` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. |
| `calculateAutoScroll` | `floor_plan_editor/operations/move.js:304-320` | `calculateAutoScroll` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. |
| `MoveOperation` (drag loop, doMove) | `floor_plan_editor/operations/move.js:16-257` | `resolveSnaps`, `constrainPositionToCanvas` | **Ported, verified** for the snap resolution and clamping: `tests/snapping.test.ts`, `tests/floor-plan-geometry.test.ts`. The RAF drag loop, autoscroll state and DOM transform are gaps. |
| `ResizeOperation.elementToScreen/screenToElement` | `floor_plan_editor/operations/resize.js:161-185` | `rotateVector`, `inverseRotateVector` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. |
| `ResizeOperation.getFixedAnchorInElement/getFixedAnchorInResizedElement` | `floor_plan_editor/operations/resize.js:187-237` | `fixedAnchorForHandle` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. Both methods share one table because the switch is identical. |
| `ResizeOperation.onMove/applyUpdate` | `floor_plan_editor/operations/resize.js:65-153,239-343` | none | **Gap**: the full resize math (projection, scale clamping, text measuring) mixed with DOM writes. |
| `RotationOperation.snapAngle` | `floor_plan_editor/operations/rotation.js:112-121` | `snapRotationAngle` | **Ported, verified**: `tests/floor-plan-geometry.test.ts`. |
| `RotationOperation` (operation) | `floor_plan_editor/operations/rotation.js:12-110` | none | **Gap**: pivot from DOM rect, RAF frames and transforms. |
| `LineResizeOperation.onMove` | `floor_plan_editor/operations/line-resize.js:51-120` | `snapRotationAngle` (line snapping part) | **Gap** for the line geometry: thresholds, fixed point and width/position math. |

### JavaScript floor-plan elements, store and POS store

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `FloorElement.getDefaultSize` | `floor_plan/elements/floor_element.js:89-98` | `defaultElementSize`, `SHAPE_TYPES` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `FloorElement.is*ResizeAllowed/isResizeMaintainRatio` | `floor_plan/elements/floor_element.js:129-143` and the overrides of table/decor/text/line/image/border_decor | `resizeCapabilities` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `FloorElement` transform defaults and `getGeometry` | `floor_plan/elements/floor_element.js:16-19,21-88,145-155` | `ELEMENT_TRANSFORM_DEFAULTS`, `calculateBoundsFromTransform` | **Ported, verified** for the defaults and bounds: `tests/floor-plan-elements.test.ts`, `tests/floor-plan-geometry.test.ts`. Setters/caching are gaps. |
| `FloorElement.getCssStyle/onEdit/setFloor/clearBoundsCache` | `floor_plan/elements/floor_element.js:120-127,157-183` | none | **Gap**: DOM style and store state. |
| `FloorTable` rounded corner default | `floor_plan/elements/table.js:9-17` | `roundedCornerForTable` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `FloorTable.getCssColorStyle/isOccupied` | `floor_plan/elements/table.js:159-177` | `tableColorStyle`, `TABLE_FREE_OPACITY` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. `isOccupied` is the caller's boolean. |
| `FloorTable.getTableContentStyle` | `floor_plan/elements/table.js:194-203` | `counterRotationDegrees` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `FloorTable.linkedPosition/computeLinkedPosition/computeParentKey/computeParentSide` | `floor_plan/elements/table.js:25-145` | none | **Gap**: table layout linkage against the store. |
| `Decor` defaults and raw serialization | `floor_plan/elements/decor.js:9-21,132-163` | `DECOR_DEFAULTS` | **Ported, verified** (defaults): `tests/floor-plan-elements.test.ts`. The raw getter is the caller's. |
| `Decor.getCssStyle/getTextCssStyle/getTransparentAreaBorderInfo/getTransparentAreaInfo` | `floor_plan/elements/decor.js:51-130,165-275` | none | **Gap**: CSS string generation and transparent-area geometry. |
| `Line` defaults | `floor_plan/elements/line.js:8-16` | `LINE_DEFAULTS` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `Line.getCssStyle` | `floor_plan/elements/line.js:28-55` | none | **Gap**: CSS. |
| `Text` resize overrides | `floor_plan/elements/text.js:23-37` | `resizeCapabilities('text')` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `Image` defaults and resize overrides | `floor_plan/elements/image.js:8-24,37-46` | `IMAGE_DEFAULTS`, `resizeCapabilities('image')` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `OnlyBorderDecor` defaults and resize | `floor_plan/elements/border_decor.js:7-20,54-56` | `ONLY_BORDER_DEFAULTS`, `resizeCapabilities('border')` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `Floor.moveDecor` | `floor_plan/elements/floor.js:162-219` | `moveDecorIndex` | **Ported, verified** (index math): `tests/floor-plan-elements.test.ts`. The array splice is the caller's. |
| `Floor.hasBgOpacity/isColorHasBgOpacity` | `floor_plan/elements/floor.js:233-239` | `hasBgOpacity`, `isColorHasBgOpacity` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `Floor.getMaxTableNumber` | `floor_plan/elements/floor.js:241-250` | `getMaxTableNumber` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `Floor.getSize/getFirstVisibleTable` | `floor_plan/elements/floor.js:281-329` | `computeFloorSize` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. Element bounds are plain inputs. |
| `Floor.getContainerStyle/getBackgroundStyle/get raw` and the element maps | `floor_plan/elements/floor.js:19-127,252-279,335-351` | none | **Gap**: CSS, caches and raw serialization. |
| `FloorPlanStore.getChangedProperties/getOldValues` | `floor_plan/floor_plan_service.js:761-778` | `getChangedProperties`, `getOldValues` | **Ported, verified**: `tests/floor-plan-utils.test.ts`. |
| `FloorPlanStore.checkNewTableNumber` | `floor_plan/floor_plan_service.js:467-471` | none | **Gap**: trivially `number >= next ? number + 1 : next`; the store state is not ported. |
| `FloorPlanStore.createDecorFromData` (dispatch) | `floor_plan/floor_plan_service.js:503-522` | `decorKindForShape` | **Ported, verified**: `tests/floor-plan-elements.test.ts`. |
| `FloorPlanStore.collectFloorData` | `floor_plan/floor_plan_service.js:118-138` | none | **Gap**: walks element raw getters and image object URLs. |
| `FloorPlanStore` edit mode, history, undo/redo, selection, save | `floor_plan/floor_plan_service.js:25-117,140-466,524-1021` | `History` only | **Gap**: reactive store state, RPC and dialogs. |
| `PosStore.firstPage` | `app/services/pos_store.js:22-31` | `firstPage` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.defaultPage` | `app/services/pos_store.js:42-50` | `defaultPage` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.shouldSelectPreset` | `app/services/pos_store.js:71-73` | `shouldSelectPreset` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.preSyncAllOrders` (floating name) | `app/services/pos_store.js:74-84` | `floatingNameForSync` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.postSyncAllOrders` (empty local orders) | `app/services/pos_store.js:85-100` | `emptyLocalOrdersMergedOnTable` | **Ported, verified**: `tests/devices-sync.test.ts`. Removing and reselecting orders are gaps. |
| `PosStore.setCustomerCount` | `app/services/pos_store.js:101-123` | `shouldAskGuestCount`, `redistributeGuestCount` | **Ported, verified** for the decisions: `tests/pos-store.test.ts`. The dialog and empty-order removal are gaps. |
| `PosStore.ensureGuestCustomerCount` | `app/services/pos_store.js:141-164` | `shouldAskGuestCount`, `redistributeGuestCount` | **Ported, verified**: `tests/pos-store.test.ts` (mirrors `ensureGuestCustomerCount` tests). |
| `PosStore.autoCourseAllocation` (course pick) | `app/services/pos_store.js:208-239` | `courseCandidatesForProduct`, `findCourseByName` | **Ported, verified**: `tests/pos-store.test.ts`. Creating/selecting the course is a gap. |
| `PosStore.mergeOrders/mergeCourses/_mergeOrders` | `app/services/pos_store.js:246-409` | none | **Gap**: record merging, preparation lines, service fees and sync. |
| `PosStore.addCourse` | `app/services/pos_store.js:899-930` | `planAddCourse` | **Ported, verified** (plan): `tests/pos-store.test.ts`. Creating records is a gap. |
| `PosStore.fireCourse/printCourseTicket` | `app/services/pos_store.js:931-965` | `courseTicketChange` | **Ported, verified** (payload): `tests/printer.test.ts` (mirrors `printCourseTicket builds note update payload`). Printing is a gap. |
| `PosStore.transferLinesToCourse` | `app/services/pos_store.js:966-1000` | `showTransferCourse` | **Ported, verified** (button decision): `tests/pos-store.test.ts`. The dialog and reassignment are gaps. |
| `PosStore.getChangeCount` | `app/services/pos_store.js:1049-1064` | `changeCount` | **Ported, verified**: `tests/pos-store.test.ts`. The websocket uiState update is a gap. |
| `PosStore.findTable` | `app/services/pos_store.js:651-657` | `findTable` | **Ported, verified**: `tests/pos-store.test.ts` (mirrors `findTable falls back to all tables`). |
| `PosStore.setTableFromUi` (parent root) | `app/services/pos_store.js:666-701` | `rootTableForUi` | **Ported, verified**: `tests/pos-store.test.ts`. The navigation and sync are gaps. |
| `PosStore.unsetTable` | `app/services/pos_store.js:710-725` | `unsetTableAction` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.prepareOrderTransfer` | `app/services/pos_store.js:833-849` | `prepareOrderTransferDecision` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.getCustomerCount` | `app/services/pos_store.js:883-886` | `customerCountOnTable` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.shouldCreatePendingOrder` | `app/services/pos_store.js:888-894` | `shouldCreatePendingOrder` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.addNewOrder` (table inheritance) | `app/services/pos_store.js:494-513` | `shouldInheritSelectedTable` | **Ported, verified**: `tests/pos-store.test.ts` (mirrors `addNewOrder keeps the table...`). Creating the order is a gap. |
| `PosStore.createOrderIfNeeded` (direct sale reuse) | `app/services/pos_store.js:515-525` | `findDirectSaleOrder` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.setTable` (empty order reuse) | `app/services/pos_store.js:587-614` | `findTableAssignmentCandidate` | **Ported, verified**: `tests/pos-store.test.ts`. The update and selection are gaps. |
| `PosStore.showSaveOrderButton` | `app/services/pos_store.js:1086-1088` | `showSaveOrderButton` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PosStore.openOrder/firstPage saveIfOrder/setup/removeOrder/onDeleteOrderConfirmed` | `app/services/pos_store.js:17-69,410-437` | none | **Gap**: store state, routing and records. |
| `PosStore.computeTableCount` | `app/services/pos_store.js:442-462` | none | **Gap**: writes uiState from preparation changes. |
| `PosStore.canEditPayment` | `app/services/pos_store.js:464-468` | `isTippedAfterPayment` | **Ported, verified** (decision): `tests/pos-order.test.ts`. The base check is the caller's. |

### JavaScript screens and widgets

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SplitBillScreen.getNumberOfProducts/newOrderPrice` | `split_bill_screen/split_bill_screen.js:49-55` | `numberOfProducts`, `newOrderPrice` | **Ported, verified**: `tests/split-bill.test.ts`. |
| `SplitBillScreen.onClickLine` (quantity) | `split_bill_screen/split_bill_screen.js:53-78` | `nextLineSelection`, `splitLinePrice` | **Ported, verified**: `tests/split-bill.test.ts`. |
| `SplitBillScreen._getLatestOrderNameStartingWith/_getSplitOrderName` | `split_bill_screen/split_bill_screen.js:84-113` | `latestOrderNameStartingWith`, `nextSplitOrderName` | **Ported, verified**: `tests/split-bill.test.ts`. |
| `SplitBillScreen._createNewSplitOrder` (course and preparation split) | `split_bill_screen/split_bill_screen.js:157-266` | `splitCourseData`, `allocatePreparationQuantities` | **Ported, verified** (helpers): `tests/split-bill.test.ts`. Record create/update/delete and discount/service fee handling are gaps. |
| `ActionpadWidget.displayOrderButton` | `actionpad_widget/actionpad_widget.js:30-35` | `displayOrderButton` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `ActionpadWidget.highlightPay` | `actionpad_widget/actionpad_widget.js:53-60` | `highlightPay` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `ActionpadWidget.displayFireCourseBtn/getCourseToFire` | `actionpad_widget/actionpad_widget.js:61-79` | `displayFireCourseButton`, `courseToFire` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `ActionpadWidget.showAddCourse` | `actionpad_widget/actionpad_widget.js:90-96` | `showAddCourse` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `ActionpadWidget.hasQuantity/categoryChanges/fireCourseBtnText` | `actionpad_widget/actionpad_widget.js:36-52,68-73` | none | **Gap/Out of scope**: translation strings and template data; the course text depends on the selected course. |
| `ControlButtons.showAddCourse/showTransferCourse` | `control_buttons/control_buttons.js:18-30` | `showAddCourse`, `showTransferCourse` | **Ported, verified**: `tests/pos-store.test.ts`. |
| `PaymentScreenPaymentLines.sendPaymentAdjust` | `payment_screen_payment_lines.js:6-22` | `adjustedPaymentAmount` | **Ported, verified**: `tests/pos-store.test.ts`. The payment interface call is a gap. |
| `PaymentScreenPaymentLines.getPaymentActionState` | `payment_screen_payment_lines.js:24-42` | `canAdjustAmountAction` | **Ported, verified**: `tests/pos-store.test.ts`. The action list is the caller's. |
| `FloorPlanBase.formatCanvasSize` | `floor_screen/floor_plan_base.js:47-52` | `formatCanvasSize` | **Ported, verified**: `tests/floor-plan-utils.test.ts`. |
| `ProductScreen.primaryOrderButton/primaryReviewButton` | `product_screen/product_screen.js:35-47` | none | **Gap**: template button decisions mixed with the store. |
| `FloorPlan.mergeOrder/ensureBoardFits/...` | `floor_screen/floor_plan/floor_plan.js` | none | **Gap**: DOM, drag and drop, store. |
| Screens (product, payment, ticket, floor, split bill), popups, navbar, numpad | the remaining `static/src/app/**` files | none | **Out of scope**: OWL components, templates, assets and translations. |
| Tours and component unit tests | `static/tests/**` | none | **Out of scope**: browser tours and component tests. |

## Gaps

- **Storage and ORM**: all `pos_restaurant` models, fields, tables, constraints,
  controllers, views, security, demo data and translations. Only the pure
  decisions listed above are ported.
- **Floor-plan persistence**: `save_floor_plan`, `get_floor_plan`, attachment
  creation/duplication/garbage collection and the websocket notification.
- **Element rendering and editing**: CSS generation, DOM measuring, the drag
  operations (`MoveOperation`, `ResizeOperation`, `RotationOperation`,
  `LineResizeOperation`), snapping guides, text editing, image loading and
  object URLs.
- **Floor-plan store**: reactive state, selection, edit mode, history
  transactions, undo/redo application, save/discard RPC.
- **POS store record mutations**: `mergeOrders`, `mergeCourses`, `addCourse`,
  order creation/deletion, table assignment writes, preparation line handling,
  sync and navigation.
- **IndexedDB data service**: the `restaurant.order.course` table options,
  cascade delete and dynamic model registration.
- **Receipts**: QWeb receipt templates, printing, and the `grouped_data`
  course grouping built by `point_of_sale`.
- **UI**: every OWL component, template, SCSS asset and translation string.

## Unknown and intentional differences

- Timestamps are plain numbers (milliseconds) instead of Python datetimes or
  luxon objects; `now` is an argument. Duration formats match the Python and
  JS sources.
- `computeDisplayName` renders a missing floor as an empty string; an empty
  Odoo recordset would render `False` in the f-string.
- `findSnaps` receives already visible targets: visibility is a separate
  predicate (`isElementVisible`) because it depends on the scroll container.
- `planAddCourse` returns the intended mutations as a plan instead of
  creating records; `preparePreparationReceipts` returns copies instead of
  mutating the receipts in place.
- The color helpers keep the source caches; a cache hit depends on earlier
  calls in the same process, exactly like Odoo's module-level maps.
