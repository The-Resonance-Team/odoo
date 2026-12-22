import { KM_FISCAL_POSITIONS, KM_SYSCEBNL_FISCAL_POSITIONS } from './fiscal-positions';
import { KM_TAX_REPORT } from './report';
import type { KmTaxReport } from './report-types';
import { KM_TAX_GROUPS, KM_SYSCEBNL_TAX_GROUPS } from './tax-groups';
import { KM_TAXES } from './taxes-km';
import { KM_SYSCEBNL_TAXES } from './taxes-syscebnl';
import {
  KM_ACCOUNT_SOURCE,
  KM_SYSCEBNL_ACCOUNT_SOURCE,
  kmCompanyDefaults,
  kmEffectiveTemplateData,
  kmSyscebnlCompanyDefaults,
  kmSyscebnlEffectiveTemplateData,
  type KmAccountTemplateSource,
  type KmTemplateData,
} from './template-defaults';
import type { KmFiscalPosition, KmTax, KmTaxGroup, KmTemplateFieldValues } from './types';

/**
 * One l10n_km chart: its template defaults plus every record the addon's data
 * files define for it. The Comoros VAT report is country-wide, so both charts
 * share the same report.
 */
export interface KmChart {
  readonly code: 'km' | 'km_syscebnl';
  readonly templateData: KmTemplateData;
  readonly company: KmTemplateFieldValues;
  readonly accountSource: KmAccountTemplateSource;
  readonly taxGroups: readonly KmTaxGroup[];
  readonly fiscalPositions: readonly KmFiscalPosition[];
  readonly taxes: readonly KmTax[];
  readonly taxReport: KmTaxReport;
}

/** The `km` chart (SYSCOHADA parent, Comoros VAT report). */
export const KM_CHART: KmChart = {
  code: 'km',
  templateData: kmEffectiveTemplateData(),
  company: kmCompanyDefaults(),
  accountSource: KM_ACCOUNT_SOURCE,
  taxGroups: KM_TAX_GROUPS,
  fiscalPositions: KM_FISCAL_POSITIONS,
  taxes: KM_TAXES,
  taxReport: KM_TAX_REPORT,
};

/** The `km_syscebnl` chart (SYSCEBNL parent, same Comoros VAT report). */
export const KM_SYSCEBNL_CHART: KmChart = {
  code: 'km_syscebnl',
  templateData: kmSyscebnlEffectiveTemplateData(),
  company: kmSyscebnlCompanyDefaults(),
  accountSource: KM_SYSCEBNL_ACCOUNT_SOURCE,
  taxGroups: KM_SYSCEBNL_TAX_GROUPS,
  fiscalPositions: KM_SYSCEBNL_FISCAL_POSITIONS,
  taxes: KM_SYSCEBNL_TAXES,
  taxReport: KM_TAX_REPORT,
};
