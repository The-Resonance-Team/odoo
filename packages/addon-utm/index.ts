// Public entry point: pure ports of Odoo 20 utm behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, DML, views, assets, the frontend and controllers are not ported;
// docs/diff/utm.md maps every method to ported, gap or out of scope.

export type { CampaignCreateValues } from './lib/names';
export {
  computeCampaignNames,
  getUniqueNames,
  planCampaignCreate,
  planNamedCreate,
  splitNameAndCount,
  uniqueNameSearchTerms,
} from './lib/names';

export type {
  FieldMetadata,
  FindOrCreateOptions,
  FindOrCreatePlan,
  FindOrCreateRecordPlan,
  TrackingField,
  UtmDefaultValues,
  UtmDefaultsInput,
  UtmRefPlan,
  UtmRefRecord,
} from './lib/mixin';
export {
  SELF_REQUIRED_UTM_REF,
  TRACKING_FIELDS,
  planFindOrCreate,
  planFindOrCreateRecord,
  planUtmDefaults,
  planUtmRef,
  protectedUtmRefs,
  trackingFields,
  trackingModels,
} from './lib/mixin';

export type {
  BlockedUtmUnlink,
  CampaignDefaults,
  SourceNameInput,
  UtmRefRecordLike,
} from './lib/models';
export {
  campaignDefaults,
  checkProtectedUtmUnlink,
  generateSourceName,
  TAG_COLOR_MAX,
  TAG_COLOR_MIN,
  tagColorFromDraw,
  UTM_MEDIUM_DEFAULTS,
  UTM_STAGE_DEFAULTS,
} from './lib/models';

export type { UtmCookiePlan } from './lib/http';
export { planUtmCookies, UTM_COOKIE_MAX_AGE } from './lib/http';
