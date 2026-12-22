/**
 * Public United Arab Emirates point of sale localization entry point: the
 * receipt conditions and header title flags of l10n_ae_pos. Implementation
 * is private under lib/ (packages/README.md).
 */
export { AE_COUNTRY_CODE, isAeCompany } from './lib/company';
export { aeReceiptHeaderFlags, withAeReceiptCondition } from './lib/receipt';
export type { AeReceiptCondition, AeReceiptHeaderFlags, AeReceiptPartner } from './lib/receipt';
