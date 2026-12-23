/**
 * Public Republic of Korea sales entry point: the proof-of-issuance
 * propagation from sale orders to invoices. Implementation is private under
 * lib/ (packages/README.md).
 */
export { KR_SALE_ISSUANCE_FIELD, computeKrSaleIssuanceType } from './lib/issuance';
export type { KrSaleIssuanceInput } from './lib/issuance';
export { krSaleInvoiceGroupingKeys, krSalePrepareInvoiceValues } from './lib/invoice';
export type { KrSalePrepareInvoiceInput } from './lib/invoice';
