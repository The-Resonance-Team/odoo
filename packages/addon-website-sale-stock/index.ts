// Public entry point: pure ports of Odoo 20 website_sale_stock behavior
// (warehouse-aware product availability, website order warehouse selection,
// pickup location address selection and delivery method defaults). The
// implementation lives in lib/ and is private (packages/README.md). The ORM
// writes, controllers, views, data, frontend JS and translated messages are
// not ported; docs/diff/website-sale-stock.md maps every method to ported, gap
// or out of scope.

export type { Domain, DomainTerm } from './lib/domain';

export type { FreeQtyByWarehouse } from './lib/availability';
export {
  computeWarehouseFreeQty,
  getShopWarehouseId,
  resolveAvailabilityWarehouseId,
} from './lib/availability';

export type { WebsiteOrderWarehouseInput } from './lib/warehouse';
export { computeWebsiteOrderWarehouseId } from './lib/warehouse';

export type {
  PickupAddressParent,
  PickupAddressPlan,
  PickupAddressPlanInput,
  PickupAddressCreateValues,
  PickupAddressDomainInput,
  PickupAddressUpdateValues,
} from './lib/res-partner';
export {
  buildPickupAddressDomain,
  canEditPickupAddress,
  excludePickupAddresses,
  planPickupAddress,
  shouldLookupState,
} from './lib/res-partner';

export type {
  PickupAddressSelection,
  PickupAddressSelectionInput,
  PickupCheckInput,
  PickupLocationData,
  PickupPartner,
} from './lib/pickup';
export {
  isPickupAddressMismatch,
  parsePickupLocationData,
  resolvePickupParent,
  selectPickupAddress,
  shouldResetPickupPartner,
} from './lib/pickup';

export type { SaleOrderCarrierChangeInput, DeliveryMethodRatingInput } from './lib/sale-order';
export {
  buildDeliveryWizardContext,
  shouldResetShippingPartner,
  shouldRestoreCustomerAddress,
} from './lib/sale-order';

export type { PickingCarrierChangeInput } from './lib/stock-picking';
export {
  checkPickupLocation,
  PICKUP_ADDRESS_REQUIRED_ERROR,
  shouldResetPickingPartner,
} from './lib/stock-picking';

export type {
  PickupLocationsInput,
  PickupLocationsResponse,
  PickupLookupAddress,
} from './lib/delivery-carrier';
export {
  buildPickupLocationsResponse,
  buildPickupLookupAddress,
  computeSupportPickupLocations,
} from './lib/delivery-carrier';

export type {
  DeliveryWizardConfirmInput,
  DeliveryWizardConfirmPlan,
} from './lib/choose-delivery-carrier';
export {
  PICKUP_POINT_REQUIRED_ERROR,
  planDeliveryWizardConfirm,
} from './lib/choose-delivery-carrier';

export { getWebsiteWarehouseDomain } from './lib/res-config-settings';
