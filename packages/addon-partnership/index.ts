// Public entry point: pure ports of Odoo 20 partnership behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/partnership.md maps every method to ported, gap or out of scope.

export type { PartnerCountGroup } from './lib/partners';
export {
  computePartnersCount,
  computePartnersLabel,
  DEFAULT_PARTNERSHIP_LABEL,
  PARTNER_GRADE_DEFAULT_ACTIVE,
  PARTNER_GRADE_DEFAULT_SEQUENCE,
  PARTNER_GRADE_ORDER,
} from './lib/partners';

export type {
  PartnerGradePricelist,
  PartnerPricelistResult,
  PartnerPricelistValues,
} from './lib/partner-pricelist';
export {
  applyPartnerGradePricelist,
  partnerPricelistConflictMessage,
} from './lib/partner-pricelist';

export {
  isSaleableTrackingType,
  PARTNERSHIP_SERVICE_TRACKING,
  PARTNERSHIP_SERVICE_TRACKING_LABEL,
  PARTNERSHIP_SERVICE_TRACKING_ONDELETE,
  PARTNERSHIP_SERVICE_TRACKING_SELECTION,
  saleableTrackingTypes,
} from './lib/partnership-product';

export type {
  AssignedGradeCheck,
  PartnershipAssignment,
  PartnershipOrderLine,
} from './lib/partnership-sale';
export {
  assignedGradeConflictMessage,
  assignedGradeIds,
  computeAssignedGradeId,
  planPartnershipAssignment,
  validateUniqueAssignedGrade,
} from './lib/partnership-sale';

export { PARTNERSHIP_MENU_XML_ID, partnershipMenuName } from './lib/partnership-settings';
