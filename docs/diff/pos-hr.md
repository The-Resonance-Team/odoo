# POS HR

## Scope

Odoo 20 `pos_hr` links Point of Sale with HR: employees log into a POS by
PIN or barcode, get role-based access, become the cashier of orders, payments,
sessions and cash moves, and appear in reports and the daily-sales wizard. This
slice adds the pure behavior in `packages/addon-pos-hr`: one root entry point,
`packages/addon-pos-hr/index.ts`, with `lib/` private. Tests import only that
root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-hr` sits in tier 3, above `addon-mail` (tier 2, whose `Domain`
type the domain builders return as the only workspace dependency). `hr` and
`point_of_sale` are represented by the tier order and by plain input values,
not by imports.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_hr/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-pos-hr` and unit-tested; it
does not mean the ORM fields, computes/stores, record rules, SQL, controllers,
views, assets, translations or DML around it are ported.

## Method mapping

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_POS_ROLE_FIELDS` | `6-11` | `POS_ROLE_FIELDS` | **Ported, verified** for the four role field names in `tests/roles-permissions.test.ts`. |
| role fields and `logged_employee_ids` | `18-39` | none | **Gap**: schema, m2m relations, related field and help strings stay with the storage layer. |
| `write` | `41-71` | `resolveManagerEmployees`, `planPosConfigWrite` | **Ported, verified** for manager resolution by company, employee-creation target selection, preserving current managers when the field is absent, appending link commands, non-mutation of `vals` and the sudo split; evidence `tests/config.test.ts`, including `test_advanced_employees_kept_on_later_write` and `test_multi_config_write_does_not_mutate_vals`. The actual writes, sudo and `action_create_employee` are the caller's. |
| `_pos_apply_exclusive_role` | `73-86` | `applyExclusiveRole` | **Ported, verified** for mutual exclusion and removal of manager-group users from non-manager roles; evidence `tests/roles-permissions.test.ts`. Recordset assignment is the caller's. |
| `_onchange_supervised_employee_ids`, `_onchange_restrictive_employee_ids`, `_onchange_cashier_employee_ids`, `_onchange_manager_employee_ids` | `88-102` | `applyExclusiveRole` | **Ported, verified** as delegations to the exclusive-role helper with `POS_ROLE_FIELDS`; evidence `tests/roles-permissions.test.ts`. Form onchange transport is a gap. |
| `_employee_domain` | `104-110` | `buildEmployeeDomain` | **Ported, verified** for the company-domain AND (user id OR any role id) shape; evidence `tests/config.test.ts`. Domain execution is the caller's. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_POS_ROLE_FIELDS` | `5-10` | `POS_SETTINGS_ROLE_FIELDS` | **Ported, verified** via the settings role-field names in `tests/roles-permissions.test.ts`. |
| related role fields | `17-24` | none | **Gap**: related fields and readonly/help metadata. |
| `create` | `26-34` | `planSettingsCreateVals`, `selectManagerEmployeeIdsForCompany` | **Ported, verified** for company-scoped manager ids and appended `[4, id]` commands without mutating input; evidence `tests/config.test.ts`, aligned with `test_settings_manager_employees_from_config_company`. Actual create is the caller's. |
| `_pos_apply_exclusive_role` | `36-49` | `applyExclusiveRole` | **Ported, verified** with settings field names; evidence `tests/roles-permissions.test.ts`. |
| `_onchange_pos_supervised_employee_ids`, `_onchange_pos_restrictive_employee_ids`, `_onchange_pos_cashier_employee_ids`, `_onchange_pos_manager_employee_ids` | `51-65` | `applyExclusiveRole` | **Ported, verified** as delegations using the settings field set; evidence `tests/roles-permissions.test.ts`. Form onchange transport is a gap. |

### `pos.order` and `pos.payment` (`models/pos_order.py`, `models/pos_payment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `employee_id` / `cashier` fields | `pos_order.py:9-10` | none | **Gap**: schema and stored compute field. |
| `_compute_cashier` | `pos_order.py:12-18` | `computeCashierName` | **Ported, verified** for employee-first, user fallback and explicit employee presence; evidence `tests/cashier-login.test.ts`. Store/recompute wiring is a gap. |
| `_prepare_pos_log` | `pos_order.py:20-27` | `resolvePosLogCashier` | **Ported, verified** for context-cashier, session-employee and order-cashier precedence; evidence `tests/cashier-login.test.ts`. Markup body formatting, translation and super call are gaps. |
| `pos.payment.employee_id` | `pos_payment.py:7` | none | **Gap**: related stored indexed field. |
| `pos.payment._compute_cashier` | `pos_payment.py:9-16` | `computeCashierName` | **Ported, verified** through the shared cashier-name helper; evidence `tests/cashier-login.test.ts`. |

### `pos.order.receipt` (`models/pos_order_receipt.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order_receipt_generate_cashier_name` | `9-10` | `receiptCashierName` | **Ported, verified** for first-word extraction and fallback, matching `test_cashier_changed_in_receipt_and_mail` ("Test Employee 3" -> "Test"); evidence `tests/cashier-login.test.ts`. Receipt generation is a gap. |

### `pos.session` (`models/pos_session.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields | `9-21` | none | **Gap**: schema, tracking and stored computed m2m. |
| `_compute_logged_employee_ids` | `23-28` | `computeLoggedEmployeeIds` | **Ported, verified** for adding once and keeping order; evidence `tests/access-session.test.ts`, aligned with `test_logged_employee_ids_tracking`. |
| `_load_pos_data_models` | `30-35` | `loadPosSessionModels` | **Ported, verified** for appending `hr.employee` when `module_pos_hr`; evidence `tests/access-session.test.ts`. |
| `_set_opening_control_data` | `37-40` | none | **Gap**: chatter message post and message author. |
| `_get_message_author` | `42-47` | none | **Gap**: related partner selection and mail author. |
| `_aggregate_payments_amounts_by_employee` | `49-63` | `aggregatePaymentsAmountsByEmployee` | **Ported, verified** for grouping, summing, `others` key/label, others-last then name sorting; evidence `tests/access-session.test.ts`. |
| `_aggregate_moves_by_employee` | `65-74` | `aggregateMovesByEmployee` | **Ported, verified** for per-employee sums and descending amount sort; evidence `tests/access-session.test.ts`. |
| `get_closing_control_data` | `76-93` | `selectDefaultCashMethodId`, `filterClosedOrderPayments`, `selectDefaultCashPayments`, `groupNonCashPaymentsByMethod` | **Ported, verified** for the payment-method selection and grouping decisions (including non-cash groups using all order payments); evidence `tests/access-session.test.ts`. Building the response dict and grouping by employee are caller steps. |
| `try_cash_in_out` | `95-99` | `cashInOutEmployeeId` | **Ported, verified** for the truthy employee_id decision; evidence `tests/access-session.test.ts`. Super call and bank-statement write are gaps. |
| `_get_cash_move_cashier_name` | `101-102` | `cashMoveCashierName` | **Ported, verified** for employee-name-or-fallback, matching `test_cash_in_out_has_no_partner` ("Test Employee"); evidence `tests/access-session.test.ts`. |

### `product.product` and `res.partner` (`models/product_product.py`, `models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `product.product._load_pos_data_fields` | `product_product.py:7-11` | `appendProductTagField` | **Ported, verified** for appending `all_product_tag_ids` to a copy; evidence `tests/data-reports.test.ts`. |
| `res.partner._load_pos_data_domain` | `res_partner.py:10-21` | `buildPartnerWorkContactDomain` | **Ported, verified** for OR-ing work contact ids only when `module_pos_hr` and ids exist; evidence `tests/config.test.ts`, aligned with `test_limited_partner_loading_includes_employee_work_contact`. Search/domain execution is a gap. |

### `hr.employee` (`models/hr_employee.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_load_pos_data_domain` | `16-19` | `buildEmployeeDomain` | **Ported, verified** through the shared employee domain builder; evidence `tests/config.test.ts`. |
| `_load_pos_data_fields` | `21-23` | `loadHrEmployeePosFields`, `POS_HR_EMPLOYEE_FIELDS` | **Ported, verified** for the three field names; evidence `tests/data-reports.test.ts`. |
| `load_pos_data_force_loading` | `25-29` | `shouldForceLoadHrEmployeePosData` | **Ported, verified** returning true; evidence `tests/data-reports.test.ts`. |
| `_load_pos_data_read` | `31-65` | `computeEmployeeLoadAccess`, `computeEmployeeRole` | **Ported, verified** for role precedence, `_user_role='admin'` for manager-group users and hashed credentials; evidence `tests/access-session.test.ts` and `tests/roles-permissions.test.ts`. Reading with `load=False`, access bypass and public fallback are gaps. |
| `get_barcodes_and_pin_hashed` | `67-77` | `hashEmployeeCredentials`, `hashCredentialValue` | **Ported, verified** for SHA-1 hex digests and null for empty values; evidence `tests/access-session.test.ts`. POS-user group check, record rules and sudo search are gaps. |
| `_unlink_except_active_pos_session` | `79-101` | `checkEmployeeUnlink` | **Ported, verified** for linked active-config filtering and exact message text; evidence `tests/employee-cleanup.test.ts`. The raise and unlink are the caller's. |
| `write` | `103-125` | `shouldSkipEmployeePosCleanup`, `planEmployeeConfigCleanup` | **Ported, verified** for skip conditions, archive cleanup across companies and company-change cleanup of other-company configs with unlink commands; evidence `tests/employee-cleanup.test.ts`, matching `test_employee_pos_config_cleanup`. Writes and sudo are the caller's. |

### Other Python files

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.bank.statement.line.employee_id` | `account_bank_statement.py:8` | none | **Gap**: schema field only. |
| `report.pos_hr.single_employee_sales_report._get_domain` | `single_employee_sales_report.py:11-17` | `singleEmployeeReportDomain` | **Ported, verified** for the employee_id filter only when selected; evidence `tests/data-reports.test.ts`. |
| `_prepare_get_sale_details_args_kwargs` | `single_employee_sales_report.py:19-22` | `applySingleEmployeeReportArgs` | **Ported, verified** for copying `data.employee_id` into kwargs; evidence `tests/data-reports.test.ts`. |
| `get_sale_details` | `single_employee_sales_report.py:24-32` | `applySingleEmployeeReportName` | **Ported, verified** for adding `employee_name` only with a selected employee; evidence `tests/data-reports.test.ts`. Employee search, super call and report rendering are gaps. |
| `report.pos.order.employee_id` | `report/pos_order_report.py:7` | none | **Gap**: report schema column. |
| `report.pos.order._select` | `report/pos_order_report.py:9-10` | `extendPosOrderReportSelect` | **Ported, verified** for the SQL fragment; evidence `tests/data-reports.test.ts`. SQL execution is a gap. |
| `report.pos.order._group_by` | `report/pos_order_report.py:12-13` | `extendPosOrderReportGroupBy` | **Ported, verified** for the SQL fragment; evidence `tests/data-reports.test.ts`. |
| `pos.daily.sales.reports.wizard.add_report_per_employee` | `wizard/pos_daily_sales_reports.py:9` | `DEFAULT_ADD_REPORT_PER_EMPLOYEE` | **Ported, verified** default true; evidence `tests/data-reports.test.ts`. |
| `_get_report_data` | `wizard/pos_daily_sales_reports.py:12-16` | `wizardReportData` | **Ported, verified** for `employee_ids` inclusion/empty list; evidence `tests/data-reports.test.ts`. |
| `_compute_employee_ids` | `wizard/pos_daily_sales_reports.py:18-23` | `computeWizardEmployeeIds` | **Ported, verified** for unique non-null mapped employee ids; evidence `tests/data-reports.test.ts`. Order search is a gap. |
| `_onchange_pos_session_id` | `wizard/pos_daily_sales_reports.py:25-29` | `shouldDisableAddReportPerEmployee`, `resolveWizardAddReportOnchange` | **Ported, verified** for disabling only with a session and no employees; evidence `tests/data-reports.test.ts`. |

### Frontend component and service patches (`static/src/app/`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CashierName.avatar` | `components/navbar/cashier_name/cashier_name.js:6-15` | `computeCashierAvatar` | **Ported, verified** for the `hr.employee.public` URL, empty without cashier and parent fallback; evidence `tests/cashier-login.test.ts`, matching `avatarAndCssClass`. |
| `CashierName.cssClass` | `cashier_name.js:17-22` | `computeCashierCssClass` | **Ported, verified**; evidence `tests/cashier-login.test.ts`. |
| `CashierName.onCashierClick` | `cashier_name.js:23-28` | none | **Gap**: UI click handler calling `selectCashier(false, true, true)`; the selection decisions are ported. |
| `Navbar.setup` cashier barcode reader | `components/navbar/navbar.js:6-16` | `findEmployeeByBarcode`, `canSwitchCashier` | **Ported, verified** for barcode lookup and switch decision; evidence `tests/access-session.test.ts` and `tests/pos-store.test.ts`. Hook registration and templates are gaps. |
| `CashierSelectionPopup.initialLimit` | `components/popups/cashier_selection_popup/cashier_selection_popup.js:15` | `DEFAULT_CASHIER_SELECTION_LIMIT` | **Ported, verified** as 5; evidence `tests/cashier-login.test.ts`. |
| `CashierSelectionPopup.displayableOptions` | `cashier_selection_popup.js:20-23` | `getDisplayableCashierOptions` | **Ported, verified** for limit and showAll; evidence `tests/cashier-login.test.ts`, matching `displayableOptions`. |
| `CashierSelectionPopup.lock` | `cashier_selection_popup.js:25-27` | none | **Gap**: UI login-screen navigation. |
| `CashierSelectionPopup.selectEmployee` | `cashier_selection_popup.js:28-31` | none | **Gap**: UI payload/close callbacks. |
| `CashierSelectionPopup.displayMoreButton` | `cashier_selection_popup.js:32-34` | `hasMoreCashierOptions` | **Ported, verified**; evidence `tests/cashier-login.test.ts`. |
| `CashMovePopup._getCashInOutExtraParams` | `components/popups/cash_move_popup/cash_move_popup.js:5-11` | `cashInOutExtraParams` | **Ported, verified** for adding `employee_id` only with `module_pos_hr`; evidence `tests/cashier-login.test.ts`. |
| `CashMovePopup.partnerId` | `cash_move_popup.js:12-16` | `resolveCashMovePartnerId` | **Ported, verified** for cashier work contact and parent fallback; evidence `tests/cashier-login.test.ts`. |
| `ClosePosPopup.hasUserAuthority` | `components/popups/closing_popup/closing_popup.js:5-14` | `hasClosingAuthority` | **Ported, verified** for admin-manager, allowed-difference and parent fallback; evidence `tests/cashier-login.test.ts`, aligned with `test_maximum_closing_difference`. |
| `DataServiceOptions.uniqueModels` | `models/data_service_options.js:5-8` | `extendUniquePosModels`, `POS_HR_UNIQUE_MODELS` | **Ported, verified** for appending `hr.employee`; evidence `tests/data-reports.test.ts`. |
| `PosOrder.getCashierName` | `models/pos_order.js:6-8` | `posOrderCashierName` | **Ported, verified** for the first word and parent fallback; evidence `tests/cashier-login.test.ts`, matching `pos_order.test.js`. |
| `PosAccessRightPlugin.checkPin` | `plugins/access_right_plugin.js:11-34` | `verifyEmployeePin` | **Ported, verified** for the final hashed PIN comparison; evidence `tests/access-session.test.ts`, aligned with `checkPin`. PIN prompt dialog and notification are gaps. |
| `getPosEmployees` | `access_right_plugin.js:39-52` | `filterPosEmployees` | **Ported, verified** for role-list union plus session user and exclusion of trusted-config employees; evidence `tests/roles-permissions.test.ts`, aligned with `pos_store.test.js`. |
| `getEmployeeByPinCode` | `access_right_plugin.js:53-59` | `filterEmployeesByPin` | **Ported, verified** for empty code and hashed match; evidence `tests/access-session.test.ts`. |
| `getEmployeeByBarcode` | `access_right_plugin.js:60-62` | `findEmployeeByBarcode` | **Ported, verified**; evidence `tests/access-session.test.ts`. |
| `employeeIsAdmin` | `access_right_plugin.js:63-66` | `computeEmployeePermissions` | **Ported, verified** (`employeeIsAdmin`); evidence `tests/permissions.test.ts`. |
| `hasProductCreationAccess` | `access_right_plugin.js:67-71` | `computeEmployeePermissions` | **Ported, verified** for admin manager plus parent and parent-only without module; evidence `tests/permissions.test.ts`, aligned with `product_info_popup.test.js` / `pos_store.test.js`. |
| `loggedCashier` | `access_right_plugin.js:72-77` | `selectLoggedCashier` | **Ported, verified**; evidence `tests/permissions.test.ts`. |
| `cashierUserId` | `access_right_plugin.js:78-83` | `resolveCashierUserId` | **Ported, verified**; evidence `tests/permissions.test.ts`. |
| `_getConnectedCashier` | `access_right_plugin.js:84-93` | `selectConnectedCashier`, `connectedCashierStorageKey` | **Ported, verified** for the storage key and loaded-employee selection (zero/falsy/missing); evidence `tests/access-session.test.ts`. Session storage I/O is a gap. |
| `hasEmployeeRole` | `access_right_plugin.js:94-99` | `hasEmployeeRole` | **Ported, verified**; evidence `tests/roles-permissions.test.ts`. |
| `canOpenRegister`, `canCloseSession`, `canPrintReport`, `canSelectPrinter`, `canAccessCustomerDisplay`, `canInstallApp`, `canEditDetails`, `canSplitOrder`, `canAccessButton`, `canAccessProductFinancials`, `canAccessQuotation`, `canAccessPricelist`, `canAccessFiscalPosition`, `canApplyDiscount`, `canApplyPromoCode`, `canApplyRewards`, `canCashMove`, `allowProductEdition`, `canSortProducts`, `canCancelOrder`, `canDeleteOrder`, `canShowPads`, `canCreateBooking`, `canEditBooking`, `canDeleteBooking`, `canAccessPaymentMethod`, `canNegateQuantity`, `canSnooze`, `canClickOrderLine`, `canAccessDebugMode`, `canAccessTotalDue`, `canSwitchSelfAvailability` | `access_right_plugin.js:100-243` | `computeEmployeePermissions` | **Ported, verified** for every role getter against its allowed role list; evidence `tests/permissions.test.ts`, aligned with `access_right_plugin.test.js` and `ticket_screen.test.js`. |
| `canGoToBackend` | `access_right_plugin.js:118-124` | `computeEmployeePermissions` | **Ported, verified** for cashier-user/session-user equality and parent fallback; evidence `tests/permissions.test.ts`, aligned with `test_go_backend`. |
| `disablePartner`, `disableClickPayment`, `disableValidateOrder`, `disableToggleFavorite`, `disableLinediscount`, `disablePriceButton`, `disableToggleOrder`, `disableBackSpaceButton`, `canSwitchSign`, `showEditPlanButton` | `access_right_plugin.js:125-234` | `computeEmployeePermissions` | **Ported, verified** for parent-OR-denied and parent-AND-allowed semantics; evidence `tests/permissions.test.ts`, aligned with `access_right_plugin.test.js` and `pos_store.test.js`. |
| `LoginScreen.barcodeCashierAction` | `screens/login_screen/login_screen.js:39-41` | none | **Gap**: barcode hook adapter; lookup and switch decisions are ported. |
| `LoginScreen.loginWithBadge` | `login_screen.js:42-51` | `findEmployeeByBarcode`, `canSwitchCashier` | **Ported, verified** for the badge lookup and switch decision; evidence `tests/access-session.test.ts` and `tests/pos-store.test.ts`. Login-screen side effects are gaps. |
| `LoginScreen.openRegister` | `login_screen.js:52-58` | none | **Gap**: UI login flag toggle/super call. |
| `LoginScreen.clickBack` | `login_screen.js:59-83` | `canProceedToBackend` | **Ported, verified** for the linked-user backend decision; evidence `tests/cashier-login.test.ts`. Notification and router navigation are gaps. |
| `LoginScreen.backBtnName` | `login_screen.js:84-86` | `loginBackButtonName` | **Ported, verified** for "Discard" while PIN login is active; evidence `tests/cashier-login.test.ts`. |
| `LoginScreen.maskedInput` | `login_screen.js:87-95` | `applyMaskedPinInput` | **Ported, verified** for append, backspace and masked bullets; evidence `tests/cashier-login.test.ts`. DOM event prevention/value write is a gap. |
| `OrderDetailsDialog.getOrderFields` | `screens/order_details_dialog.js:5-18` | `applyOrderDetailsEmployee` | **Ported, verified** for served_by value/condition and non-mutation; evidence `tests/cashier-login.test.ts`. |
| `PosStore.setup` | `services/pos_store.js:9-28` | `planEmployeeBufferFlush` | **Ported, verified** for the online buffer write plan and clearing; evidence `tests/pos-store-order.test.ts`. Login flag, initial navigation and event listener are gaps. |
| `PosStore.employeeIsAdmin` | `pos_store.js:29-32` | `computeEmployeePermissions` | **Ported, verified** via the shared role check; evidence `tests/permissions.test.ts`, matching `pos_store.test.js`. |
| `PosStore.afterProcessServerData` | `pos_store.js:33-39` | `selectConnectedCashier` | **Ported, verified** for restoring the stored cashier; evidence `tests/access-session.test.ts`. Logged-in signal state is a gap. |
| `PosStore.createNewOrder` | `pos_store.js:40-48` | `resolveOrderEmployeeAssignment` | **Ported, verified**; evidence `tests/pos-store-order.test.ts`, aligned with `createNewOrder` test. |
| `PosStore.setCashierUpdateSession` | `pos_store.js:49-63` | none | **Gap**: online ORM write, offline employee buffer push and reload-if-session-deleted; the buffer flush is ported. |
| `PosStore.setCashier` | `pos_store.js:64-79` | `shouldClaimEmptyOrder`, `resolveNumpadModeAfterCashierChange` | **Ported, verified** for claiming line-less orders and resetting price mode; evidence `tests/pos-store-order.test.ts`, aligned with `price mode follows the active cashier's price rights`. Session write/order mutation are gaps. |
| `PosStore.checkPreviousLoggedCashier` | `pos_store.js:80-91` | `selectConnectedCashier` | **Ported, verified** for stored-cashier selection; evidence `tests/access-session.test.ts`. Set/reset cashier side effects are gaps. |
| `PosStore.setCashierFromBadge` | `pos_store.js:92-105` | `canSwitchCashier` | **Ported, verified** for every condition branch; evidence `tests/pos-store.test.ts`. PIN dialog prompt is a gap. |
| `PosStore.selectCashier` | `pos_store.js:106-173` | `resolveCashierCandidates`, `evaluateCashierSelection` | **Ported, verified** for current-cashier exclusion, empty/no-cashiers, wrong PIN, list and single match, PIN prompt requirement, login permission and LoginScreen navigation; evidence `tests/pos-store.test.ts`, aligned with `selectCashier` and list tests. Dialog/notification/router calls are gaps. |
| `PosStore.addLineToCurrentOrder` | `pos_store.js:174-187` | `resolveNewLineOrderEmployeeAssignment` | **Ported, verified** for hr.employee cashier assignment; evidence `tests/pos-store-order.test.ts`, aligned with `addLineToCurrentOrder`. Order/line mutation is a gap. |
| `PosStore.getSyncAllOrdersContext` | `pos_store.js:192-199` | `syncAllOrdersContext` | **Ported, verified** for adding `current_cashier_id`; evidence `tests/pos-store-order.test.ts`. |
| `PosStore.logEmployeeMessage` | `pos_store.js:200-211` | none | **Gap**: RPC call to `pos.session.log_partner_message`. |
| `PosStore.shouldShowOpeningControl` | `pos_store.js:215-220` | `shouldShowOpeningControlForModule` | **Ported, verified**; evidence `tests/pos-store-order.test.ts`, aligned with `shouldShowOpeningControl`. |
| `PosStore.canEditPayment` | `pos_store.js:221-226` | `canEditPaymentForModule` | **Ported, verified**; evidence `tests/pos-store-order.test.ts`, aligned with `feedback_screen.test.js`. |
| `PosStore.handleUrlParams` | `pos_store.js:227-235` | `resolveLoginRedirect` | **Ported, verified** for skipping params and navigating to LoginScreen when locked; evidence `tests/pos-store-order.test.ts`. Router navigation is a gap. |
| `OrderPaymentValidation.validateOrder` | `utils/order_payment_validation.js:5-11` | `resolveOrderEmployeeAssignment` | **Ported, verified** for assigning the logged cashier with `module_pos_hr`; evidence `tests/pos-store-order.test.ts`, aligned with `validateOrder` test. Super validation is a gap. |

## Verified versus unknown

**Verified** by `packages/addon-pos-hr/tests/` (95 tests across 9 files):
role-field exclusivity and settings names; employee role precedence and
assignments; every `access_right_plugin` role/permission getter; POS employee
filtering; employee/partner domain builders; manager resolution, config write
plans, settings create vals, cleanup and unlink guard; SHA-1 credentials,
PIN/barcode lookup, loaded access and connected cashier; session logged
employees, model loading, closing payment selection/grouping and cash move
helpers; cashier names, receipt first word, cash move params/partner, closing
authority, avatar/css class, order details, selection popup options, masked PIN
and login helpers; cashier candidate/evaluation/switch decisions, order
employee assignment, price mode, opening control, payment edit, URL redirect
and buffer flush; field/model lists, single-employee report helpers, report
SQL fragments and wizard decisions. Expected values are transcribed from the
Odoo source and the named Odoo tests; no differential run against a live Odoo
is included.

**Unknown**: exact translated messages/notifications and QWeb markup/asset
pipelines, the live ORM recordset/search/read access checks (including the
`hr.employee` public fallback and field rules), whether a real database write
sequence produces the same sudo/normal split under all field-command shapes,
and browser interaction behavior of the components, tours and hooks.

## Gaps

- **Schema and ORM fields**: all pos_hr model fields, relations, related fields,
  tracking, stored computes, indexes, report SQL views/columns and wizard
  transient fields remain storage/ORM work; only their pure decisions and field
  lists are ported.
- **DML and access**: record writes, sudo writes, `action_create_employee`,
  record rules, group checks, unlink raises, searches and read/load calls stay
  with the caller. `PosStore.setCashierUpdateSession` network/offline buffer
  handling and `logEmployeeMessage` RPC are not ported.
- **Mail and receipts**: `_prepare_pos_log` Markup formatting,
  `_set_opening_control_data` chatter and `_get_message_author` partner
  selection, receipt template rendering and `get_sale_details` report output
  are not ported; only their pure cashier/name decisions are.
- **Frontend UI and browser**: Owl components/templates, QWeb view xpaths,
  barcode hooks, dialogs, notifications, router calls, sessionStorage and
  localStorage I/O, the online event listener, focus/autofocus, masked DOM
  input writes and tours/tests are out of scope. Their pure decision helpers are
  in `lib/cashier.ts`, `lib/login.ts`, `lib/pos-store.ts` and
  `lib/access.ts`.
- **Reports**: the single-employee report search and super flow,
  `report.pos.order` SQL execution and report rendering are not ported; only
  domain/args/name/SQL-fragment helpers are.
- **Translations**: Odoo `_()` labels are plain English defaults
  (`Others`, `Discard`), with labels injectable where they are data.

## Evidence

`odoo-old/addons/pos_hr/` (`models/`, `report/`, `wizard/`,
`static/src/app/`, `tests/`, `static/tests/unit/`) and the tests under
`packages/addon-pos-hr/tests/`.
