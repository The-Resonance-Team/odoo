/**
 * Public Spain localization entry point: pure partner identification, invoice
 * classification, VAT regime codes, chart-template defaults and Canary
 * switching. Implementation is private under lib/ (packages/README.md).
 */
export {
  EU_COUNTRY_CODES,
  ES_ADDITIONAL_IDENTIFIERS,
  additionalIdentifierType,
  ediPartnerInfo,
  esAdditionalIdentifiersForCompany,
  hasPartnerIdentification,
  isCompanyForEsPartner,
  isForeignPartner,
  isFreelancer,
  splitVat,
} from './lib/partner';
export type {
  EsAdditionalIdentifierMetadata,
  EsPartnerCompanyInput,
  EsPartnerIdentification,
  EsPartnerIdentifier,
  EsPartnerIdOtro,
  EsPartnerIdType,
  EsPartnerInfo,
  EsPartnerInfoOptions,
  SplitVat,
} from './lib/partner';

export {
  INVOICE_TYPES_BY_USE,
  availableInvoiceTypes,
  computeInvoiceType,
  invoiceTypeSelection,
  isDua,
  isSimplifiedInvoiceType,
  refundReasonSelection,
  reverseInvoiceType,
} from './lib/invoice-type';
export type { EsInvoiceType, EsInvoiceTypeInput, EsMoveType } from './lib/invoice-type';

export {
  DEFAULT_REGIME_CODE,
  ES_APPLICABILITY_SELECTION,
  ES_EXEMPT_REASON_SELECTION,
  ES_TAX_TYPE_DEFAULT,
  ES_TAX_TYPE_SELECTION,
  MAIN_TAX_TYPES,
  REGIME_CODES_BY_USE,
  REGIME_CODES_IGIC_SALE_EXTRA,
  REGIME_CODE_LABELS,
  SPECIAL_VAT_REGIME_CODES,
  SPECIAL_VAT_REGIME_SELECTION,
  SUJETO_TAX_TYPES,
  computeMoveRegimeCodes,
  regimeAvailableCodes,
  regimeCodeAeat,
  regimeCodeSelection,
  taxApplicability,
  validTaxRegimeCode,
} from './lib/regime-code';
export type {
  EsLineRegimeCodes,
  EsMoveRegimeCodes,
  EsMoveRegimeCodesInput,
  EsRegimeUse,
  EsTaxClassification,
} from './lib/regime-code';

export {
  ES_CHART_TEMPLATES,
  ES_COMMON_COMPANY_DEFAULTS,
  ES_COMMON_JOURNAL_DEFAULTS,
  esChartParentChain,
  esChartTemplateDefaults,
} from './lib/chart-template';
export type {
  EsChartTemplateData,
  EsChartTemplateDefaults,
  EsTemplateDefaultValue,
  EsTemplateFieldValues,
  EsTemplateRefModel,
} from './lib/chart-template';

export {
  ES_COMMON_ACCOUNT_DEFAULTS,
  ES_FULL_ACCOUNT_DEFAULTS,
  esChartAccountDefaults,
} from './lib/account-defaults';

export {
  CANARY_FISCAL_POSITION_XMLIDS,
  MAINLAND_ES_EXCLUDED_STATE_CODES,
  MAINLAND_FISCAL_POSITION_XMLIDS,
  canaryTaxSwitchPlan,
  fiscalPositionAutoApplyPlan,
  isCanaryState,
} from './lib/canary';
export type { EsCanarySwitchInput, EsCanaryTaxSwitchPlan } from './lib/canary';
