// Pure port of Odoo 20 mailing.mailing._prepare_statistics_email_values
// (odoo-old/addons/mass_mailing_crm/models/mailing_mailing.py:57-75).

import { formatDecimalizedNumber } from './format';

export interface StatisticsKpi {
  readonly kpi_col1?: { readonly value: string; readonly col_subtitle: string };
  readonly kpi_name?: string;
  readonly kpi_tip?: string;
  readonly [key: string]: unknown;
}

export interface StatisticsEmailValues {
  readonly kpi_data: StatisticsKpi[];
  readonly [key: string]: unknown;
}

export interface PrepareStatisticsInput {
  readonly values: StatisticsEmailValues;
  /** Whether self.user_id is set. */
  readonly hasUserId: boolean;
  /** Whether env['crm.lead'].has_access('read'). */
  readonly hasCrmLeadReadAccess: boolean;
  readonly crmLeadCount: number;
}

const LEADS_TIP_TEXT =
  'Looking to turn your mailings into leads? Use your sales team\'s email as the reply-to address.';
const LEADS_DOC_URL =
  'https://www.odoo.com/documentation/latest/applications/sales/crm/acquire_leads/email_manual.html';
const LEADS_DOC_URL_TEXT = 'Learn More';

/**
 * Adjust the statistics email values with the lead KPI when the user and
 * access conditions hold. Returns a new values object; inputs are not mutated.
 */
export function prepareStatisticsEmailValues(
  input: PrepareStatisticsInput,
): StatisticsEmailValues {
  const values = { ...input.values, kpi_data: [...input.values.kpi_data] };
  if (!input.hasUserId) return values;
  if (!input.hasCrmLeadReadAccess) return values;
  if (values.kpi_data.length < 2 || !values.kpi_data[1]) return values;

  const kpi = { ...values.kpi_data[1] };
  kpi.kpi_col1 = {
    value: formatDecimalizedNumber(input.crmLeadCount, 0),
    col_subtitle: 'LEADS',
  };
  kpi.kpi_name = 'lead';
  if (!input.crmLeadCount) {
    kpi.kpi_tip =
      LEADS_TIP_TEXT +
      " <a href='" +
      LEADS_DOC_URL +
      "'>" +
      LEADS_DOC_URL_TEXT +
      '</a>';
  }
  values.kpi_data[1] = kpi;
  return values;
}
