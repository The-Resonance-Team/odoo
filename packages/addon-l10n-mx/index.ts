/**
 * Public Mexico localization entry point: chart/tax bundle, chart-template
 * defaults and the pure behavior of Odoo 20's l10n_mx. Implementation is
 * private under lib/ (packages/README.md).
 */
export {
  MX_ACCOUNTS,
  MX_ACCOUNT_TAGS,
  MX_ASSETS,
  MX_COUNTS,
  MX_DEPRECIATION_MODELS,
  MX_FISCAL_POSITIONS,
  MX_PROVENANCE,
  MX_TAXES,
  MX_TAX_GROUPS,
  MX_UOMS,
} from './lib/bundle';
export type {
  MxAccountBundleRow,
  MxAccountTagBundleRow,
  MxAssetBundleRow,
  MxBundleCounts,
  MxBundleProvenance,
  MxDepreciationModelBundleRow,
  MxFiscalPositionBundleRow,
  MxRepartitionBundleRow,
  MxTaxBundleRow,
  MxTaxGroupBundleRow,
  MxTranslatedText,
  MxUomBundleRow,
} from './lib/bundle';

export {
  MX_ACCOUNT_PARENT_XMLIDS,
  mxAccountParentXmlid,
  mxCashDifferenceAccountDefaults,
  mxChartTemplateDefaults,
} from './lib/template-defaults';
export type {
  MxCashDifferenceAccountDefault,
  MxChartTemplateDefaults,
  MxTemplateDefaultValue,
  MxTemplateFieldValues,
  MxTemplateRefModel,
} from './lib/template-defaults';

export {
  MX_CREDIT_BALANCE_TAG_XMLID,
  MX_DEBIT_BALANCE_TAG_XMLID,
  mxAccountInternalGroup,
  mxBalanceTagForAccount,
} from './lib/account-tags';
export type { MxAccountTagInput, MxInternalGroup } from './lib/account-tags';

export {
  MX_PRODUCT_DISPLAY_TYPE,
  MX_REFUND_MOVE_TYPE,
  mxRefundProductAccountId,
} from './lib/move-line-account';
export type { MxRefundLineAccountInput } from './lib/move-line-account';

export {
  MX_DEFAULT_TAX_FACTOR_TYPE,
  MX_SAT_TAX_TYPES,
  MX_TAX_FACTOR_TYPES,
  mxSatTaxType,
} from './lib/tax';
export type { MxSatTaxType, MxTaxFactorType } from './lib/tax';

export {
  MX_CHART_TEMPLATE_CODE,
  MX_COUNTRY_CODE,
  MX_COUNTRY_XMLID,
  MX_RFC_PLACEHOLDER,
  isMexicoCountryCode,
} from './lib/mexico';

export {
  MX_DIOT_REPORT,
  mxDiotColumnFor,
  mxDiotExpressionFor,
  mxDiotTagReferences,
} from './lib/diot';
export type {
  MxDiotColumn,
  MxDiotEngine,
  MxDiotExpression,
  MxDiotLine,
  MxDiotReport,
  MxDiotReportHeader,
  MxDiotTagReference,
} from './lib/diot';

export { MxPortError } from './lib/errors';
export type { MxPortErrorCode } from './lib/errors';
