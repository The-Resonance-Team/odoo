/**
 * Public Belgian POS restaurant localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export { BePosRestaurantError } from './lib/errors';
export type { BePosRestaurantErrorCode } from './lib/errors';
export {
  chartTemplateRef,
  companyXmlid,
  isBelgianChartTemplate,
  recordRef,
  suffixedRefName,
} from './lib/refs';
export type { BePosRefContext, BePosRefRecord } from './lib/refs';
export {
  beTakeoutFiscalPositionPlan,
  TAKEOUT_FISCAL_POSITION_NAME,
  TAKEOUT_FISCAL_POSITION_XMLID,
  TAKEOUT_PRESET_XMLIDS,
  TAKEOUT_REQUIRED_TAX_XMLIDS,
  TAKEOUT_TAX_NAME_SUFFIX,
  TAKEOUT_TAX_XMLID,
} from './lib/takeout-fiscal-position';
export type { BeTakeoutFiscalPositionPlan } from './lib/takeout-fiscal-position';
export { ALCOHOL_TAX_XMLID, beBarDemoTaxPlan, COCKTAILS_CATEGORY_XMLID } from './lib/bar-demo-data';
export type { BeBarDemoContext, BeBarDemoTaxPlan, BeBarProduct } from './lib/bar-demo-data';
export { beRestaurantOnboardingPlan, MAIN_RESTAURANT_CONFIG_XMLID } from './lib/onboarding';
export type { BeRestaurantOnboardingContext, BeRestaurantOnboardingPlan } from './lib/onboarding';
export {
  bePosRestaurantAccountTax,
  createTagMapper,
  derefAccountTags,
  parseTemplateCsv,
  TAX_TAG_DELIMITER,
} from './lib/template-tax';
export type {
  AccountTag,
  CsvRow,
  TagMapper,
  TagMapperOptions,
  TagReference,
  TemplateCommand,
  TemplateCreateCommand,
  TemplateFieldKind,
  TemplateFieldKinds,
  TemplateRecords,
  TemplateRecordValues,
  TemplateSetCommand,
  TemplateValue,
} from './lib/template-tax';
