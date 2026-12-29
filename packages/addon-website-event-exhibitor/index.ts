// Public entry point: pure ports of Odoo 20 website_event_exhibitor model
// behavior. Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_event_exhibitor.md maps every method. Controller and
// browser decisions are the ./frontend entry point.

export { computeIsInOpeningHours, floatToTime } from './lib/opening-hours';
export type { OpeningHoursInput, TimeOfDay } from './lib/opening-hours';

export { isHtmlEmpty } from './lib/html';

export {
  computeCountryFlagUrl,
  computeSponsorUrl,
  computeSponsorWebsiteUrl,
  computeWebsiteDescription,
  computeWebsiteImageSource,
  DEFAULT_EXHIBITOR_TYPE,
  DEFAULT_SPONSOR_IMAGE_URL,
  DEFAULT_SPONSOR_RIBBON_STYLE,
  EXHIBITOR_TYPES,
  SPONSOR_RIBBON_STYLES,
  synchronizeWithPartner,
} from './lib/event-sponsor';
export type { ExhibitorType, SponsorRibbonStyle, WebsiteImageSource } from './lib/event-sponsor';

export {
  addExhibitorMenuField,
  addExhibitorMenuTypeField,
  computeEventTypeExhibitorMenu,
  computeExhibitorMenu,
  computeSponsorCount,
  EXHIBITOR_MENU_FIELD,
  EXHIBITOR_MENU_SEQUENCE,
  exhibitorMenuEntry,
  MENU_TYPE_EXHIBITOR,
  MENU_TYPE_EXHIBITOR_LABEL,
  MENU_TYPE_EXHIBITOR_ONDELETE,
  shouldUpdateExhibitorMenuEntry,
} from './lib/event-event';
export type { ExhibitorMenuInput, MenuUpdateInput, WebsiteMenuEntry } from './lib/event-event';

export { defaultSponsorTypeSequence, pickDefaultSponsorTypeId } from './lib/event-sponsor-type';

export {
  buildProfilePageJsonldVals,
  buildSponsorReadValues,
  getBreadcrumbItems,
  getSponsorSearchDetail,
  planSponsorJsonld,
  prepareJsonldVals,
  SPONSOR_READ_FIELDS,
} from './lib/event-sponsor-search';
export type {
  BreadcrumbInput,
  BreadcrumbItem,
  JsonldSponsorInput,
  SponsorJsonldPlan,
  SponsorJsonldPlanInput,
  SponsorReadInput,
  SponsorSearchDetail,
  SponsorSearchDetailInput,
  SponsorSearchFieldMapping,
} from './lib/event-sponsor-search';

export { appendSponsorSearchDetail } from './lib/website';

export type { Domain, DomainLeaf, DomainTerm, IdName } from './lib/types';
