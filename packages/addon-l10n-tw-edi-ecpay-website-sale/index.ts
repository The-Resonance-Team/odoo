/**
 * Public Taiwan ECPay e-invoicing website-sale entry point: the pure,
 * DB-free behavior of Odoo 20's l10n_tw_edi_ecpay_website_sale (checkout-step
 * completion and breadcrumb, carrier API decisions, invoicing-info form
 * defaults/validation/write values/render context, address validation and
 * paper-format decisions, and the checkout interaction state transitions).
 * Implementation is private under lib/ (packages/README.md).
 *
 * The ORM models and fields, controllers, routes, views, templates, static
 * assets, HTTP client and translations are out of scope;
 * docs/diff/l10n-tw-edi-ecpay-website-sale.md maps every Odoo item to
 * ported, gap or out of scope.
 */

export { isEcpayEnabled, isTwFiscalEcpayEnabled } from './lib/company';
export type { EcpayCompany } from './lib/company';

export {
  isLoveCodeValid,
  isMobileBarcodeValid,
  isTaxIdValid,
  loveCodeCheckPayload,
  mobileBarcodeCheckPayload,
  taxIdCheckPayload,
} from './lib/carrier';
export type {
  EcpayCarrierResponse,
  LoveCodeCheckPayload,
  MobileBarcodeCheckPayload,
  TaxIdCheckPayload,
} from './lib/carrier';

export {
  INVOICING_INFO_STEP_HREF,
  addInvoicingInfoBreadcrumbDomain,
  checkInvoicingInfoCompletion,
  shouldExcludeInvoicingInfoStep,
  validateCheckoutStepCompletion,
} from './lib/checkout';
export type {
  BreadcrumbInput,
  CheckoutStepCompletionInput,
  CheckoutStepDomainLeaf,
  InvoicingInfoCompletionInput,
} from './lib/checkout';

export {
  REQUIRE_PAPER_FORMAT_FIELD,
  addRequirePaperFormatCommercialField,
  planAddressEcpayValues,
  prepareAddressFormEcpayValues,
} from './lib/partner';
export type {
  AddressCompanyContactPlan,
  AddressEcpayPlan,
  AddressEcpayPlanInput,
  AddressFormEcpayInput,
  AddressFormEcpayValues,
} from './lib/partner';

export {
  PHONE_INVALID_MESSAGE,
  TAX_ID_INVALID_MESSAGE,
  reformatPhoneNumber,
  validateAddressValues,
} from './lib/address';
export type {
  AddressValidationBase,
  AddressValidationInput,
  AddressValidationResult,
  AddressValues,
} from './lib/address';

export {
  DONATION_CODE_INVALID,
  INVOICING_INFO_POST_URL,
  MOBILE_BARCODE_INVALID,
  STORAGE_CODE_AND_CODE_2_REQUIRED,
  STORAGE_CODE_REQUIRED,
  buildInvoicingInfoRenderContext,
  invoicingInfoFormValues,
  invoicingInfoPageDefaults,
  invoicingInfoWriteValues,
  validateInvoicingInfoForm,
} from './lib/invoicing-info';
export type {
  CarrierChoice,
  InvoicingInfoDefaultValues,
  InvoicingInfoErrors,
  InvoicingInfoOrderValues,
  InvoicingInfoRenderContext,
  InvoicingInfoRenderContextInput,
  InvoicingInfoRequest,
  InvoicingInfoValidators,
  InvoicingInfoWriteValues,
} from './lib/invoicing-info';

export {
  CITIZEN_CERTIFICATE_REGEX,
  LOVE_CODE_REGEX,
  MOBILE_BARCODE_REGEX,
  onCarrierNumberInput,
  onCarrierTypeChange,
  onDonateCheckboxChange,
  onLoveCodeInput,
  requirePaperFormatFieldVisible,
  setCarrierNumberValidity,
  setLoveCodeValidity,
  setupInvoicingInfoState,
} from './lib/invoicing-info-frontend';
export type {
  InvoicingInfoInteractionState,
  InvoicingInfoSetupInput,
} from './lib/invoicing-info-frontend';
