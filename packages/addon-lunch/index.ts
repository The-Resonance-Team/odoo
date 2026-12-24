// Public entry point: pure ports of Odoo 20 lunch models and controller
// decisions. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, records, crons, mail, views, assets and the SQL report view are
// not ported; docs/diff/lunch.md maps every method to its status.

export type { CalendarDate, DateParts, OdooDateTime, TimeOfDay } from './lib/dates';
export {
  addCalendarDays,
  calendarDateAt,
  compareCalendarDates,
  daysInMonth,
  floatToTime,
  formatCalendarDate,
  formatOdooDateTime,
  makeCalendarDate,
  parseCalendarDate,
  parseOdooDateTime,
  utcCalendarDate,
  wallClockToUtc,
  weekdayIndexOf,
} from './lib/dates';

export type { RoundingMethod } from './lib/numbers';
export { floatIsZero, floatRepr, floatRound, sumNumbers } from './lib/numbers';

export type { DomainLeaf, LunchOrderState, OdooDomain, WeekdayName, Weekdays } from './lib/common';
export {
  ALL_WEEKDAYS,
  andDomains,
  domainLeaf,
  LUNCH_ORDER_STATES,
  LUNCH_ORDER_STATE_SELECTION,
  orDomains,
  WEEKDAY_TO_NAME,
  WORK_WEEK,
} from './lib/common';

export type { CronSyncInput, CronSyncValues } from './lib/cron';
export { planCronSync } from './lib/cron';

export type {
  AlertAvailabilityValues,
  AlertCronSyncInput,
  AlertDefaults,
  AlertMode,
  AlertNotificationInput,
  AlertNotificationPlan,
  AlertOrderRow,
  AlertRecipient,
} from './lib/lunch-alert';
export {
  ALERT_CRON_DEPENDS,
  ALERT_MODES,
  ALERT_NOTIFICATION_TIME_RANGE_MESSAGE,
  ALERT_RECIPIENTS,
  alertCronCode,
  alertCronName,
  buildAlertOrderDomain,
  checkAlertNotificationTime,
  computeAlertAvailableToday,
  computeAlertDefaults,
  computeAlertRecipientWeeks,
  isAlertCronRequired,
  planAlertChatNotification,
  planAlertCronSync,
  searchAlertAvailableToday,
} from './lib/lunch-alert';

export type {
  ProductSupplierRow,
  RelationalCommand,
  SupplierActiveRow,
  SupplierAvailabilityValues,
  SupplierButtons,
  SupplierDefaults,
  SupplierDelivery,
  SupplierOrderCountRow,
  SupplierOrderDateRow,
  SupplierSendBy,
  ToppingQuantity,
} from './lib/lunch-supplier';
export {
  applyToppingCategories,
  computeSupplierAvailableOnDate,
  computeSupplierAvailableToday,
  computeSupplierButtons,
  computeSupplierDefaults,
  computeSupplierDisplayName,
  computeSupplierOrderDeadlinePassed,
  planCancelFutureDays,
  planSupplierProductActivation,
  searchSupplierAvailableToday,
  SUPPLIER_CRON_DEPENDS,
  SUPPLIER_DELIVERY,
  SUPPLIER_SEND_BY,
  TOPPING_QUANTITIES,
} from './lib/lunch-supplier';

export type { SupplierCronSyncInput } from './lib/lunch-supplier-cron';
export {
  AUTOMATIC_EMAIL_TIME_RANGE_MESSAGE,
  checkAutomaticEmailTime,
  planSupplierCronSync,
  supplierCronCode,
  supplierCronName,
} from './lib/lunch-supplier-cron';

export type {
  EmailOrderRow,
  EmailSupplierValues,
  SupplierEmailLine,
  SupplierEmailOrder,
  SupplierEmailSite,
  SupplierEmailSummary,
  SupplierOrderRow,
} from './lib/lunch-supplier-orders';
export {
  checkSendAutoEmail,
  isCurrentOrder,
  planSendOrders,
  selectCurrentOrders,
  SEND_BY_MAIL_ERROR,
  summarizeOrdersForEmail,
  SUPPLIER_EMAIL_SUBJECT,
} from './lib/lunch-supplier-orders';

export type { CurrencyFormat } from './lib/format';
export { formatCurrency } from './lib/format';

export { computeToppingDisplayName } from './lib/lunch-topping';

export {
  CASHMOVE_DISPLAY_LABEL,
  computeCashmoveDisplayName,
  computeCashmoveReportAmount,
  computeCashmoveReportOrderDescription,
  computeWalletBalance,
  isCashmoveReportOrder,
} from './lib/lunch-cashmove';

export type {
  ExtractedToppings,
  OrderCreateDecision,
  OrderMatchDefaults,
  OrderMatchLine,
  OrderMatchValues,
  OrderWriteLine,
  OrderWritePlan,
  QuantityUpdate,
  ToppingCommand,
  ToppingValue,
} from './lib/lunch-order-merge';
export {
  convertToppingIds,
  decideOrderCreate,
  extractToppings,
  findMatchingLines,
  planOrderWrite,
  planUpdateQuantity,
} from './lib/lunch-order-merge';

export type {
  NotifyTranslation,
  OrderActionPlan,
  OrderNotification,
  OrderNotifyPlan,
  OrderNotifyRow,
  OrderStateAction,
  ToppingQuantityLine,
  UserOrderRow,
} from './lib/lunch-order';
export {
  checkReorder,
  checkToppingQuantities,
  checkWallet,
  compareOrderOrder,
  computeAvailableToppings,
  computeDisplayAddButton,
  computeDisplayReorderButton,
  computeDisplayToppings,
  computeOrderAvailableOnDate,
  computeOrderDeadlinePassed,
  computeOrderProductImages,
  computeOrderTotalPrice,
  isOrderEditable,
  LUNCH_NOTIFICATION_SUBJECT,
  LUNCH_ORDER_DEFAULTS,
  planOrderAction,
  planOrderNotify,
  PRODUCT_UNAVAILABLE_MESSAGE,
  stateAfterAction,
  TOPPING_QUANTITY_ERRORS,
  VENDOR_UNAVAILABLE_MESSAGE,
  VENDOR_UNAVAILABLE_TODAY_MESSAGE,
  WALLET_CHECK_MESSAGE,
} from './lib/lunch-order';

export type { ProductActiveRow } from './lib/lunch-product';
export {
  checkActiveCategories,
  checkActiveSuppliers,
  compareProductOrder,
  computeIsFavorite,
  computeIsNew,
  computeLastOrderDates,
  computeProductImage,
  favoriteCommands,
  planSyncActiveFromRelated,
  PRODUCT_CATEGORY_ARCHIVED_MESSAGE,
  PRODUCT_SUPPLIER_ARCHIVED_MESSAGE,
  searchIsAvailableAt,
} from './lib/lunch-product';

export { computeProductCount, planSyncActiveProducts } from './lib/lunch-product-category';

export {
  LUNCH_LIGHT_GROUP_XMLIDS,
  LUNCH_NOTIFY_MESSAGE_DEFAULT,
  LUNCH_SETTINGS_RELATED_FIELDS,
  LUNCH_USER_FIELDS,
} from './lib/lunch-misc';

export type {
  CurrentLine,
  LunchLocation,
  LunchUserInfosInput,
  OrderLinePayload,
  OrderLineSource,
  OrderedState,
  OrderTotals,
} from './lib/lunch-controller';
export {
  buildAlertDomain,
  buildLunchUserInfos,
  buildOrderLinePayload,
  checkUserImpersonation,
  computeDashboardLocation,
  computeLowestState,
  computeOrderTotals,
  filterCurrentLines,
  filterTrashLines,
  IMPERSONATION_ERROR,
  ORDER_STATE_PRIORITY,
  planPay,
  resolveUserLocation,
  sortOrderLinesByDate,
} from './lib/lunch-controller';
