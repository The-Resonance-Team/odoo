/** Public base addon entrypoint for synthetic identity tracers. */

export { migrateResCurrencyBatch } from './lib/currency-owner';
export { migrateResPartnerBatch } from './lib/partner-owner';

export type {
  CompleteNameOptions,
  PartnerCategoryNode,
  PartnerDisplayNameOptions,
  PartnerDisplayNameValues,
  PartnerNameValues,
} from './lib/partner-display-name';
export {
  computePartnerCategoryDisplayName,
  computePartnerDisplayName,
  getPartnerCompleteName,
} from './lib/partner-display-name';

export type { CommercialPartnerNode } from './lib/partner-commercial';
export { computeCommercialPartner } from './lib/partner-commercial';

export type { AddressParts, DisplayAddressOptions } from './lib/partner-address';
export { displayAddress, getAddressFormat, reorderAddressFields } from './lib/partner-address';

export type {
  CompanyPartnerLink,
  PartnerCompanyValues,
  PartnerNameCheckValues,
} from './lib/partner-validation';
export {
  checkPartnerCompany,
  checkPartnerName,
  checkPartnerParent,
} from './lib/partner-validation';
