// Public entry point: pure ports of Odoo 20 purchase_alternative (call for
// tender alternatives between RFQs): group membership plans, the confirm
// warning and compare/create actions, best tender lines, line clearing and
// choosing, the alternative wizard values and warnings, the warning wizard
// plans and the widget decisions. Implementation lives in lib/ and is private
// (packages/README.md). Views, data, security, assets, the ORM and the Owl
// components are not ported; docs/diff/purchase_alternative.md maps every
// method to ported, unknown or out of scope.

export {
  ALTERNATIVE_PURCHASE_ORDERS_ACTION_NAME,
  ALTERNATIVE_WARNING_TITLE,
  COMPARE_LINES_ACTION_NAME,
  CREATE_ALTERNATIVE_ACTION_NAME,
  LOCKED_ORDER_LINE_STATES,
  NAMED_DISPLAY_TYPES,
  NOTHING_TO_CLEAR_MESSAGE,
  NOTHING_TO_CLEAR_TITLE,
  OPEN_ALTERNATIVE_ORDER_STATES,
  SKIP_ALTERNATIVE_CHECK,
  SOME_NOT_CLEARED_MESSAGE,
  SOME_NOT_CLEARED_TITLE,
  computeAlternativePoDomain,
  hasNamedDisplayType,
  isLockedOrderLineState,
  isOpenAlternativeState,
} from './lib/selection';
export type { DomainLeaf, DomainValue } from './lib/selection';

export {
  planAlternativeLinkWrite,
  planOriginAlternativeCreate,
  planPurchaseGroupMerge,
  selectGroupsToUnlink,
} from './lib/groups';
export type {
  AlternativeLinkWriteInput,
  AlternativeLinkWritePlan,
  OriginAlternativeCreateInput,
  OriginAlternativeCreatePlan,
  PurchaseGroup,
  PurchaseGroupMergeInput,
  PurchaseGroupMergePlan,
} from './lib/groups';

export {
  buildCompareAlternativeLinesAction,
  buildCreateAlternativeAction,
  computeMergedAlternativeIds,
  planAlternativeConfirm,
  selectOpenAlternativeOrderIds,
} from './lib/order';
export type {
  AlternativeConfirmAction,
  AlternativeConfirmInput,
  AlternativeOrderState,
  CompareAlternativeLinesAction,
  CompareAlternativeLinesInput,
  CreateAlternativeAction,
} from './lib/order';

export {
  computePriceTotalCc,
  getTenderBestLines,
  planChooseLines,
  planClearQuantities,
} from './lib/order-line';
export type {
  ChooseLinesInput,
  ChooseLinesPlan,
  ChoiceLine,
  ClearQuantitiesPlan,
  ClearableLine,
  Notification,
  TenderBestLines,
  TenderLine,
} from './lib/order-line';

export {
  COPY_PRODUCTS_DEFAULT,
  buildAlternativeCreateAction,
  computeAlternativeCreateContext,
  computeAlternativeLineValues,
  computeAlternativeOrderValues,
  computePurchaseWarnMsg,
  formatPartnerWarning,
  formatProductWarning,
  groupSupplierTemplateIdsByPartner,
} from './lib/alternative-create';
export type {
  AlternativeCreateAction,
  AlternativeLineValues,
  AlternativeOrderValues,
  AlternativeOrderValuesInput,
  AlternativeOrigin,
  AlternativeOriginLine,
  AlternativePartner,
  PurchaseWarnMsgInput,
  SupplierInfo,
  WarnLineInfo,
  WarnPartnerInfo,
} from './lib/alternative-create';

export {
  planCancelAlternatives,
  planKeepAlternatives,
  selectAlternativeOrderIdsToCancel,
} from './lib/alternative-warning';
export type {
  AlternativeWarningPlan,
  CancelAlternativesInput,
  WarningOrder,
} from './lib/alternative-warning';

export {
  computeBestCellClassSuffix,
  isCurrentRecord,
  selectCompareOrderId,
  shouldOpenRecord,
  shouldShowUnlinkButton,
} from './lib/js-widgets';
export type { BestFields, CompareContext, UnlinkButtonVisibilityInput } from './lib/js-widgets';
