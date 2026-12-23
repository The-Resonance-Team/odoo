/**
 * Public Philippine sale discount-privilege entry point.
 * Implementation is private under lib/ (packages/README.md).
 *
 * Pure port of the Odoo 20 `l10n_ph_sale` addon: the sale-order bridge of the
 * discount-privilege wizard. ORM fields, views, access rules and the shared
 * wizard flow (owned by `addon-l10n-ph-invoice`) are out of scope; see
 * docs/diff/l10n-ph-sale.md.
 */

export {
  discountPrivilegeWizardAction,
  discountPrivilegeWizardValues,
  hasDiscountPrivilege,
} from './lib/sale-order';
export type {
  DiscountPrivilegeWizardAction,
  DiscountPrivilegeWizardActionInput,
  DiscountPrivilegeWizardValues,
  HasDiscountPrivilegeInput,
  OrderLinePrivilegeState,
} from './lib/sale-order';

export {
  discountPriceDetails,
  invoiceLinePrivilegeValues,
  isProductLine,
  skipDiscountAmounts,
} from './lib/sale-order-line';
export type {
  DiscountPriceDetails,
  DiscountPriceDetailsInput,
  InvoiceLinePrivilegeSource,
  InvoiceLinePrivilegeValues,
  ProductLineState,
  TaxIdsSetCommand,
} from './lib/sale-order-line';

export {
  autopopulateWizardLineIds,
  checkCanModify,
  documentFields,
  extendAvailableFilters,
  lineSource,
} from './lib/discount-privilege-wizard';
export type {
  AutopopulateWizardInput,
  AvailableFilterLine,
  AvailableFilters,
  CanModifyInput,
  WizardLineCreateCommand,
  WizardLineForOrder,
  WizardLineSource,
  WizardLineSourceInput,
} from './lib/discount-privilege-wizard';

export { discountableOrderLines } from './lib/sale-order-discount';
export type { DiscountableOrderLine } from './lib/sale-order-discount';
