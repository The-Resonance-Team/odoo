// Public Malta Point of Sale entry point: the pure decisions of the compliance
// letter wizard (country check, English date format, report data and action).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/l10n-mt-pos.md maps every Odoo method to ported, gap or out of scope.

export { dayOrdinalSuffix, formatComplianceLetterDate } from './lib/compliance-letter-date';
export type { CalendarDate } from './lib/compliance-letter-date';

export {
  COMPLIANCE_LETTER_REPORT,
  MALTA_COMPANY_REQUIRED_MESSAGE,
  MALTA_COUNTRY_CODE,
  ODOO_MAJOR_VERSION,
  complianceLetterAction,
  complianceLetterData,
  maltaCompanyError,
  planComplianceLetter,
} from './lib/compliance-letter';
export type {
  ComplianceLetterAction,
  ComplianceLetterCompany,
  ComplianceLetterData,
  ComplianceLetterPlan,
} from './lib/compliance-letter';
