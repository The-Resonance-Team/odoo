// Public entry point: pure ports of Odoo 20 pos_restaurant behavior
// (floor-plan geometry, colors, history, elements and snapping; order, course,
// table, store, split-bill and device-sync decisions; preparation printing;
// POS data loading declarations and floor-plan config data).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/pos_restaurant.md maps every Odoo method to ported, gap or out of
// scope.

// --- floor plan: geometry ---------------------------------------------------
export type { Bounds, BoundsCorners, Point, TransformElement } from './lib/floor-plan-geometry';
export {
  calculateBoundsFromTransform,
  Matrix2D,
  normDeg,
  toDeg,
  toRad,
} from './lib/floor-plan-geometry';
export type { BoardSize } from './lib/floor-plan-canvas';
export {
  calculateAutoScroll,
  constrainPositionToCanvas,
  EXPAND_PAD,
  expandBoardSize,
  MAX_SCROLL_SPEED,
  MIN_VISIBLE_SIZE,
  SCROLL_ZONE,
  snapRotationAngle,
} from './lib/floor-plan-canvas';
export type { FixedTopLeftInput } from './lib/floor-plan-transforms';
export {
  calculatePositionWithFixedTopLeft,
  fixedAnchorForHandle,
  inverseRotateVector,
  rotateVector,
} from './lib/floor-plan-transforms';

// --- floor plan: border hit-testing ----------------------------------------
export type { LocalPoint, ShapeConfig } from './lib/border-detection';
export {
  distanceToBorder,
  isClickOnBorder,
  isPointInsideShape,
  transformPointToLocal,
} from './lib/border-detection';

// --- floor plan: colors and textures --------------------------------------
export type { ColorChoice, ColorInfo, Rgba } from './lib/colors';
export { getColorInfo, getColorRGBA, getColors, getColorSet } from './lib/colors';
export type { FloorTexture } from './lib/floor-texture';
export {
  FLOOR_TEXTURE,
  FLOOR_TEXTURE_PREFIX,
  getFloorTextureCss,
  isFloorTextureId,
  STATIC_IMG_BASE_URL,
} from './lib/floor-texture';

// --- floor plan: history and object helpers -------------------------------
export { History } from './lib/history';
export {
  applyDefaults,
  eventCoords,
  formatCanvasSize,
  getChangedProperties,
  getOldValues,
  opacityToTransparency,
  removeNullishAndDefault,
  transparencyToOpacity,
} from './lib/floor-plan-utils';
export type { EventCoords } from './lib/floor-plan-utils';

// --- floor plan: elements and snapping -------------------------------------
export type {
  ElementKind,
  FloorElementBounds,
  FloorSize,
  LayerDirection,
  ResizeCapabilities,
  ShapeType,
  Size,
} from './lib/floor-plan-elements';
export {
  computeFloorSize,
  counterRotationDegrees,
  DECOR_DEFAULTS,
  decorKindForShape,
  defaultElementSize,
  ELEMENT_TRANSFORM_DEFAULTS,
  FLOOR_DEFAULTS,
  getMaxTableNumber,
  hasBgOpacity,
  IMAGE_DEFAULTS,
  isColorHasBgOpacity,
  LINE_DEFAULTS,
  moveDecorIndex,
  ONLY_BORDER_DEFAULTS,
  resizeCapabilities,
  roundedCornerForTable,
  SHAPE_TYPES,
  TABLE_FREE_OPACITY,
  tableColorStyle,
} from './lib/floor-plan-elements';
export type {
  ResolvedSnaps,
  SnapCandidate,
  SnapGuide,
  SnapMovingElement,
  SnapResult,
  SnapTarget,
  VisibleArea,
} from './lib/snapping';
export { findSnaps, isElementVisible, resolveSnaps, SNAP_THRESHOLD } from './lib/snapping';

// --- orders, courses and tables --------------------------------------------
export type {
  CleanupLine,
  CourseCleanupInput,
  CourseCleanupResult,
  OrderTable,
  SortableCourse,
} from './lib/pos-order';
export {
  amountPerGuest,
  clampCustomerCount,
  cleanCourses,
  computeOrderDuration,
  floatingOrderNameAfterPartner,
  formatOrderDuration,
  isBooked,
  isDirectSale,
  isDirectSaleCandidate,
  isFilledDirectSale,
  isEmptyOrder,
  isTippedAfterPayment,
  nextCourseIndex,
  restaurantOrderName,
  sortCourses,
  tableOrderDuration,
} from './lib/pos-order';
export type { CourseInfo, OrderCourseLike } from './lib/pos-course';
export {
  canMergeOnCourse,
  courseInfo,
  courseIsEmpty,
  courseIsReadyToFire,
  courseIsSelected,
  ensureCourseSelection,
  selectedCourse,
} from './lib/pos-course';
export type { TableLink, TableLookup } from './lib/restaurant-table';
export {
  computeDisplayName,
  nextParentId,
  rootTableId,
  tableIsParent,
  tableName,
} from './lib/restaurant-table';

// --- POS store, split bill and device synchronisation ----------------------
export type {
  AssignableOrder,
  CountedOrder,
  Page,
  ParentLinkedTable,
  TableLike,
  TransferDecision,
} from './lib/pos-store';
export {
  customerCountOnTable,
  defaultPage,
  findDirectSaleOrder,
  findTable,
  findTableAssignmentCandidate,
  firstPage,
  floatingNameForSync,
  isConfigShareable,
  prepareOrderTransferDecision,
  redistributeGuestCount,
  rootTableForUi,
  shouldAskGuestCount,
  shouldCreatePendingOrder,
  shouldInheritSelectedTable,
  shouldSelectPreset,
} from './lib/pos-store';
export type { AddCoursePlan, CategoryCourse, UnsetTableAction } from './lib/pos-store-ui';
export {
  adjustedPaymentAmount,
  canAdjustAmountAction,
  changeCount,
  courseCandidatesForProduct,
  courseToFire,
  displayFireCourseButton,
  displayOrderButton,
  findCourseByName,
  highlightPay,
  planAddCourse,
  showAddCourse,
  showSaveOrderButton,
  showTransferCourse,
  unsetTableAction,
} from './lib/pos-store-ui';
export type {
  PreparationAllocation,
  PreparationTransfer,
  PrepLineQuantity,
} from './lib/split-bill';
export {
  allocatePreparationQuantities,
  latestOrderNameStartingWith,
  newOrderPrice,
  nextLineSelection,
  nextSplitOrderName,
  numberOfProducts,
  splitCourseData,
  splitLinePrice,
} from './lib/split-bill';
export type {
  EmptyOrderCleanup,
  SyncOrder,
  TableMergePlan,
  TableOrderGroup,
} from './lib/devices-sync';
export {
  buildTableMergePlan,
  emptyLocalOrdersMergedOnTable,
  groupOpenOrdersByTable,
  shouldMergeTableOrders,
} from './lib/devices-sync';

// --- preparation printing --------------------------------------------------
export type { ReceiptLike, RestaurantReceiptContext } from './lib/printer';
export {
  courseTicketChange,
  preparePreparationReceipts,
  preparationExtraData,
  setRestaurantReceiptCommonData,
} from './lib/printer';

// --- POS data loading and config -------------------------------------------
export type { Domain, DomainLeaf } from './lib/pos-data';
export {
  courseCategoryFilter,
  extendLoadFields,
  orderCourseLoadDomain,
  POS_CATEGORY_LOAD_FIELDS,
  POS_COURSE_LOAD_FIELDS,
  POS_ORDER_LINE_LOAD_FIELDS,
  POS_PRESET_LOAD_FIELDS,
  posSessionModels,
  RESTAURANT_FLOOR_LOAD_FIELDS,
  RESTAURANT_ORDER_COURSE_LOAD_DEPENDENCIES,
  RESTAURANT_ORDER_COURSE_LOAD_FIELDS,
  RESTAURANT_POS_SESSION_MODELS,
  RESTAURANT_TABLE_LOAD_FIELDS,
  restaurantFloorLoadDomain,
  restaurantTableLoadDomain,
} from './lib/pos-data';
export type {
  FloorPlanData,
  FloorPlanFloorSource,
  FloorPlanImageCheck,
  FloorPlanTableSource,
  SplitLayoutData,
} from './lib/pos-config';
export {
  checkFloorPlanImageMimetype,
  computeFloorPlan,
  DEFAULT_FLOOR_PLAN_TABLE_LAYOUT,
  defaultFloorValues,
  defaultTableValues,
  FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES,
  floorPlanImageDomain,
  floorPlanImageError,
  floorPlanImageGcCutoff,
  floorPlanImageName,
  floorWriteBlockedByOpenSession,
  forbiddenChangeFields,
  nextCourseSequence,
  shouldClearFloorIds,
  shouldDefaultIfacePrintbill,
  splitLayoutServerData,
} from './lib/pos-config';
export type { Domain as ModelDomain } from './lib/pos-models';
export {
  firedDateOnCreate,
  firedDateOnWrite,
  hasDraftOrders,
  isStorableDefault,
  MASTER_PRESET_REFS,
  openOrderSearchDomain,
  presetUnlinkBlocked,
  unlinkBlockedByOpenSession,
  wouldCreateCycle,
} from './lib/pos-models';
