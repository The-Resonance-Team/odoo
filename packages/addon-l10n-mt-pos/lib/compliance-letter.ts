// Pure port of the compliance letter wizard of Odoo 20 l10n_mt_pos.
// Source: odoo-old/addons/l10n_mt_pos/wizards/compliance_letter.py:5-32.
// The QWeb report, form view, menu, access rule and translations stay out of
// scope; docs/diff/l10n-mt-pos.md maps each method.

import { formatComplianceLetterDate, type CalendarDate } from './compliance-letter-date';

/**
 * `release.major_version` returned by `_get_odoo_version` (:31-32). The pinned
 * Odoo 20 checkout is 20.0 (`odoo/release.py:15-16`).
 */
export const ODOO_MAJOR_VERSION = '20.0';

/** The country the wizard requires (`generate_letter`, :12). */
export const MALTA_COUNTRY_CODE = 'MT';

/**
 * The `UserError` of `generate_letter` (:12-13), English source string. The
 * `_()` translation wrapper is not ported.
 */
export const MALTA_COMPANY_REQUIRED_MESSAGE =
  "Compliance letters can only be created for companies registered in Malta. Please ensure the company's country is set to Malta.";

/**
 * The `ir.actions.report` values of `report_compliance_letter`
 * (reports/compliance_letter_report.xml:40-48) used by `report_action` (:22).
 */
export const COMPLIANCE_LETTER_REPORT = {
  name: 'Compliance Letter',
  reportName: 'l10n_mt_pos.report_compliance_letter_template',
  reportType: 'qweb-pdf',
} as const;

/** The company values the wizard reads (:9, :12-20). */
export interface ComplianceLetterCompany {
  /** `company_id.country_id.code`; null/undefined when no country is set. */
  readonly countryCode?: string | null;
  /** `company_id.name` (:18). */
  readonly name: string;
  /** `company_id.vat` (:19); Odoo's False becomes null. */
  readonly vat?: string | null;
  /**
   * `company_id.partner_id.address` (:20), i.e. `_display_address(
   * without_name=True)`. `addon-base` ports that formatter as
   * `displayAddress`; the caller passes its result.
   */
  readonly address: string;
}

/** The `data` dict of `generate_letter` (:15-21). */
export interface ComplianceLetterData {
  readonly version: string;
  readonly date: string;
  readonly name: string;
  readonly vat: string | null;
  readonly address: string;
}

/**
 * The `ir.actions.report` action returned by `report_action([], data=data)`
 * (:22), in Odoo's key order.
 */
export interface ComplianceLetterAction {
  readonly context: Readonly<Record<string, unknown>>;
  readonly data: ComplianceLetterData;
  readonly type: 'ir.actions.report';
  readonly report_name: string;
  readonly report_type: string;
  readonly name: string;
}

/** `generate_letter` (:11-22): the error to raise, or the action to return. */
export interface ComplianceLetterPlan {
  readonly error: string | null;
  readonly data: ComplianceLetterData | null;
  readonly action: ComplianceLetterAction | null;
}

/**
 * The country check of `generate_letter` (:12-13): the UserError message
 * unless the company's country code is exactly 'MT', null otherwise. A
 * missing country is an error and the comparison is case-sensitive, as in
 * Odoo.
 */
export function maltaCompanyError(countryCode: string | null | undefined): string | null {
  return countryCode === MALTA_COUNTRY_CODE ? null : MALTA_COMPANY_REQUIRED_MESSAGE;
}

/**
 * The data dict of `generate_letter` (:15-21) with `_get_odoo_version`
 * (:31-32) and `_get_formatted_date` (:24-29) inlined.
 */
export function complianceLetterData(
  company: ComplianceLetterCompany,
  today: CalendarDate,
): ComplianceLetterData {
  return {
    version: ODOO_MAJOR_VERSION,
    date: formatComplianceLetterDate(today),
    name: company.name,
    vat: company.vat ?? null,
    address: company.address,
  };
}

/**
 * `report_action([], data=data)` (:22) for `report_compliance_letter`: no
 * docids, the caller's context and the data. The external-layout configurator
 * branch of `report_action`
 * (odoo/addons/base/models/ir_actions_report.py:888-891) depends on the user
 * and the company layout, so it is not ported.
 */
export function complianceLetterAction(
  data: ComplianceLetterData,
  context: Readonly<Record<string, unknown>> = {},
): ComplianceLetterAction {
  return {
    context,
    data,
    type: 'ir.actions.report',
    report_name: COMPLIANCE_LETTER_REPORT.reportName,
    report_type: COMPLIANCE_LETTER_REPORT.reportType,
    name: COMPLIANCE_LETTER_REPORT.name,
  };
}

/**
 * `generate_letter` (:11-22) as a plan: raise `error` when it is set,
 * otherwise return `action` (which carries `data`). The ORM `self.env.ref`
 * resolution and the raise itself stay in the caller.
 */
export function planComplianceLetter(
  company: ComplianceLetterCompany,
  today: CalendarDate,
  context: Readonly<Record<string, unknown>> = {},
): ComplianceLetterPlan {
  const error = maltaCompanyError(company.countryCode);
  if (error !== null) {
    return { error, data: null, action: null };
  }
  const data = complianceLetterData(company, today);
  return { error: null, data, action: complianceLetterAction(data, context) };
}
