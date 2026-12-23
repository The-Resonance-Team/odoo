/**
 * Public Peru POS localization entry point: pure decisions from Odoo 20's
 * l10n_pe_pos. Implementation is private under lib/ (packages/README.md).
 * docs/diff/l10n-pe-pos.md maps every method to ported, gap or out of scope.
 */
export { applyConsumidorFinalToPosDataRead, limitedPartnersLoading } from './lib/pos-config';
export type { PartnerLoadEntry, PosDataReadRecord } from './lib/pos-config';
export {
  CITY_DISTRICT_POS_DATA_FIELDS,
  RES_CITY_POS_DATA_FIELDS,
  partnerPosDataFields,
  posDataModels,
} from './lib/pos-data';
export { CONSUMIDOR_FINAL_PARTNER_XMLID, consumidorFinalUnlinkError } from './lib/partner';
export { applyReceiptIdentifier } from './lib/receipt';
export type { PosReceiptData, ReceiptContext, ReceiptIdentifierVals } from './lib/receipt';
export { applyReceiptIdentifierFromMetadata, selectReceiptIdentifier } from './lib/printer';
export type {
  AdditionalIdentifierMetadata,
  PrinterPartner,
  PrinterReceiptData,
  SelectedIdentifier,
} from './lib/printer';
export { defaultPartnerId, isPeruvianCompany, peruvianCityData } from './lib/pos-store';
export type { PeruvianCityData, PosCompany } from './lib/pos-store';
export { validateOrder } from './lib/order-validation';
export type {
  MissingIdentificationDialog,
  OrderValidationDecision,
  OrderValidationInput,
  ValidationPartner,
} from './lib/order-validation';
export { refundPartnerAction, shouldForceInvoice } from './lib/screens';
export type { RefundPartnerAction, RefundPartnerInput } from './lib/screens';
