// Public entry point: pure ports of the Odoo 20 website_sale_slides addon
// ("Sell Courses": website_slides + website_sale). Implementation lives in
// lib/ and is private (packages/README.md). ORM wiring, searches, writes,
// controllers, views, data, assets and translations are not ported;
// docs/diff/website_sale_slides.md maps every method to ported, gap or out of
// scope.

export type { CurrencyFormat, FormatAmountValues, LanguageFormat } from './lib/amount';
export { formatAmount } from './lib/amount';

export type {
  AddToCartAllowedValues,
  CourseChannelName,
  MultilineDescriptionValues,
  ReorderAllowedValues,
  ServiceTrackingTooltipValues,
  UpdatedQuantity,
  VerifyUpdatedQuantityValues,
} from './lib/course-product';
export {
  SERVICE_TRACKING_COURSE,
  SERVICE_TRACKING_COURSE_LABEL,
  computeProductMultilineDescriptionSale,
  getProductTypesAllowZeroPrice,
  getServiceTrackingBlacklist,
  isAddToCartAllowed,
  isReorderAllowed,
  prepareServiceTrackingTooltip,
  verifyUpdatedQuantity,
} from './lib/course-product';

export type {
  CourseChannelState,
  CourseOfferJsonld,
  CourseOfferJsonldValues,
  CourseOfferProduct,
  CourseProductCombinationInfo,
  CourseProductState,
  MergeCourseDetailJsonldValues,
  ProductPublishPlan,
  ProductPublishSyncValues,
  ProductSaleRevenueValues,
  RevenueChannel,
  SaleReportRevenueRow,
} from './lib/course-channel';
export {
  COURSE_PRODUCT_DOMAIN,
  PAYMENT_ENROLL,
  PAYMENT_ENROLL_DELETE_VALUES,
  PAYMENT_ENROLL_OPTION,
  buildCourseOfferJsonldVals,
  checkCourseChannelProduct,
  computeProductSaleRevenues,
  computeSaleReportActionDomain,
  getDefaultCourseProductId,
  mergeCourseDetailJsonldVals,
  planProductPublishSync,
} from './lib/course-channel';

export type {
  BuildCourseProductOptionsValues,
  ChannelProductInfo,
  ChannelProductInfoValues,
  CourseChannelMembershipValues,
  CourseChannelPartner,
  CourseMembershipPlan,
  CourseMembershipsValues,
  CourseProductOption,
  CourseProductOptionValues,
  CourseSaleChannel,
  CourseSaleOrder,
  CourseSaleOrderLine,
  PrepareCourseMembershipsValues,
} from './lib/course-sale';
export {
  buildCourseProductOptions,
  computeChannelProductInfo,
  planCourseChannelMemberships,
  prepareCourseMemberships,
} from './lib/course-sale';

export type {
  AddCourseToCartPlan,
  ChannelData,
  Dataset,
  ExtractChannelDataValues,
  JoinClickChannel,
  JoinClickPlan,
  JoinClickValues,
  JoinCoursePlan,
} from './lib/course-interactions';
export {
  extractChannelData,
  planChannelServiceData,
  planJoinClick,
} from './lib/course-interactions';
