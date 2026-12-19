// Public entry point: pure ports of Odoo 20 event_booth_sale behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/event-booth-sale.md maps every method. The ORM writes, the mail
// and UTM wiring, the views and the data files are not ported.

export type { BoothDomain, DomainLeaf } from './lib/domain';
export { NEGATIVE_DOMAIN_OPERATORS } from './lib/domain';

export type { BoothMultilineDescriptionInput, LinkedSaleOrderBooth } from './lib/booth';
export {
  boothConfirmationValues,
  checkBoothUnlink,
  getBoothMultilineDescription,
} from './lib/booth';

export type {
  BoothCategoryImageInput,
  BoothCategoryPriceInclInput,
  BoothCategoryPriceInput,
  BoothCategoryPriceReduceInput,
  BoothCategoryPriceReduceTaxincInput,
  BoothCategoryServiceTrackingInput,
  BoothCategoryTaxComputer,
  BoothCategoryTaxes,
  BoothCategoryTaxInput,
} from './lib/booth-category';
export {
  checkBoothCategoryServiceTracking,
  computeBoothCategoryImage,
  computeBoothCategoryPrice,
  computeBoothCategoryPriceIncl,
  computeBoothCategoryPriceReduce,
  computeBoothCategoryPriceReduceTaxinc,
} from './lib/booth-category';

export type {
  BoothConfirmationValues,
  BoothRegistrationSource,
  OrderCancellation,
  PendingRegistration,
  PendingRegistrationCancellationInput,
  PendingRegistrationCancellationPlan,
} from './lib/registration';
export {
  BOOTH_CONFIRMATION_FIELDS,
  buildBoothReservedMessage,
  computeRegistrationContactEmail,
  computeRegistrationContactName,
  computeRegistrationContactPhone,
  planPendingRegistrationCancellation,
  registrationConfirmationValues,
} from './lib/registration';

export type {
  EventBoothConfirmationCheck,
  EventBoothCountRow,
  EventBoothOrderLine,
} from './lib/sale-order';
export {
  buildBoothListDomain,
  checkEventBoothLinesConfigured,
  computeEventBoothCount,
  getProductCatalogDomain,
} from './lib/sale-order';

export type {
  BoothRegistrationCreateValues,
  BoothRegistrationLine,
  BoothRegistrationSyncInput,
  BoothRegistrationSyncPlan,
  OnchangeEventIdBoothInput,
  OnchangeProductIdBoothInput,
} from './lib/sale-order-line';
export {
  checkSingleEventRegistrations,
  computeEventBoothPendingIds,
  onchangeEventIdBooth,
  onchangeProductIdBooth,
  planBoothRegistrationSync,
  searchEventBoothPendingIds,
} from './lib/sale-order-line';

export type { EventBoothUpdateLine, EventBoothUpdatePlan, PendingBooth } from './lib/booth-update';
export { planEventBoothUpdate } from './lib/booth-update';

export type {
  BoothDisplayPriceBooth,
  BoothDisplayPriceInput,
  MultilineDescriptionSaleInput,
} from './lib/line-display';
export {
  computeBoothDisplayPrice,
  getSaleOrderLineMultilineDescriptionSale,
} from './lib/line-display';

export type {
  LinkedBoothCategory,
  ProductServiceTrackingCheckInput,
  ProductTemplateServiceTrackingCheckInput,
} from './lib/product';
export {
  checkProductServiceTracking,
  checkProductTemplateServiceTracking,
  onchangeTypeEventBooth,
  prepareServiceTrackingTooltip,
  serviceTrackingBlacklist,
} from './lib/product';

export { getEventBoothSaleFieldsWhitelist } from './lib/type-booth';

export type { BoothConfiguratorSelection } from './lib/configurator';
export { checkNoBoothIds, computeBoothConfiguratorSelection } from './lib/configurator';
