// Public entry point: pure ports of Odoo 20 website_sale_gelato behavior
// (cart mix guard for Gelato/non-Gelato deliverable products, publish and print
// image guards, and the Gelato address length-limit bridge used by website
// checkout). Implementation lives in lib/ and is private (packages/README.md).
//
// Manifest depends on sale_gelato and website_sale; this package ports the
// bridge decisions only. Controllers, QWeb templates, XML data, ORM writes,
// hooks, mail, delivery rate calls and the sale_gelato/website_sale base
// implementations are not ported. docs/diff/website_sale_gelato.md maps every
// method to ported, gap or out of scope.

export type {
  GelatoCartLine,
  GelatoCartProduct,
  VerifyUpdatedQuantityResult,
} from './lib/cart-mix';
export { gelatoMixWarning, mixesGelatoProducts, verifyUpdatedQuantity } from './lib/cart-mix';

export type {
  GelatoPrintImage,
  GelatoPrintImageTemplate,
  GelatoPublishTemplate,
} from './lib/publish-guard';
export {
  canPublishGelatoTemplate,
  canRemoveGelatoPrintImage,
  gelatoTemplateEcommerceDescription,
  PRINT_IMAGES_REQUIRED_MESSAGE,
  publishGelatoTemplateError,
  removeGelatoPrintImageError,
  UNPUBLISH_BEFORE_REMOVING_PRINT_IMAGES_MESSAGE,
} from './lib/publish-guard';

export type {
  GelatoAddressField,
  GelatoAddressInput,
  GelatoAddressLengthError,
} from './lib/address';
export {
  checkDeliveryAddressForGelato,
  GELATO_ADDRESS_MAX_LENGTHS,
  GELATO_CHECKOUT_FIELD_MAX_LENGTHS,
  getGelatoAddressLengthErrors,
  isDeliveryAddressAcceptableForGelato,
  isGelatoAddressLengthValid,
} from './lib/address';
