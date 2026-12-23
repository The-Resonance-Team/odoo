/**
 * Xmlid and company resolution shared by the Belgian POS restaurant plans.
 *
 * Sources (Odoo 20):
 * - account/models/chart_template.py:1267-1271 (`company_xmlid`)
 * - account/models/chart_template.py:1273-1277 (`ref`)
 * - point_of_sale/models/pos_config.py:1422-1427 (`_get_suffixed_ref_name`)
 */
import { BePosRestaurantError } from './errors';

/** A record an xmlid resolves to, reduced to what the plans read. */
export interface BePosRefRecord {
  readonly id: number;
  /** `name` in the current language. */
  readonly name: string;
}

/** The refs and company values a plan resolves against. */
export interface BePosRefContext {
  readonly companyId: number;
  readonly rootCompanyId: number;
  /** Every xmlid `env.ref` can resolve, with its record. */
  readonly refs: ReadonlyMap<string, BePosRefRecord>;
}

/**
 * `company_xmlid` (chart_template.py:1267-1271): a bare xmlid gets the
 * `account.<company_id>_` prefix; a dotted xmlid is returned unchanged.
 */
export function companyXmlid(xmlid: string, companyId: number): string {
  if (xmlid.includes('.')) return xmlid;
  return `account.${companyId}_${xmlid}`;
}

/**
 * `env.ref` over the supplied ref map. A missing record raises Odoo's
 * ValueError message when `raiseIfNotFound` is true
 * (base/models/ir_model.py:2368).
 */
export function recordRef(
  xmlid: string,
  refs: ReadonlyMap<string, BePosRefRecord>,
  raiseIfNotFound: false,
): BePosRefRecord | null;
export function recordRef(
  xmlid: string,
  refs: ReadonlyMap<string, BePosRefRecord>,
  raiseIfNotFound?: true,
): BePosRefRecord;
export function recordRef(
  xmlid: string,
  refs: ReadonlyMap<string, BePosRefRecord>,
  raiseIfNotFound = true,
): BePosRefRecord | null {
  const record = refs.get(xmlid);
  if (record) return record;
  if (raiseIfNotFound) {
    throw new BePosRestaurantError(
      'record_not_found',
      `External ID not found in the system: ${xmlid}`,
    );
  }
  return null;
}

/**
 * `account.chart.template.ref` (chart_template.py:1273-1277): the company's
 * own xmlid first, then the root company's, both through `company_xmlid`.
 */
export function chartTemplateRef(
  xmlid: string,
  context: BePosRefContext,
  raiseIfNotFound: false,
): BePosRefRecord | null;
export function chartTemplateRef(
  xmlid: string,
  context: BePosRefContext,
  raiseIfNotFound?: true,
): BePosRefRecord;
export function chartTemplateRef(
  xmlid: string,
  context: BePosRefContext,
  raiseIfNotFound = true,
): BePosRefRecord | null {
  const own = recordRef(companyXmlid(xmlid, context.companyId), context.refs, false);
  if (own) return own;
  const rootXmlid = companyXmlid(xmlid, context.rootCompanyId);
  return raiseIfNotFound
    ? recordRef(rootXmlid, context.refs)
    : recordRef(rootXmlid, context.refs, false);
}

/**
 * `(chart_template or '').startswith('be')`: the case-sensitive prefix test
 * that gates every Belgian branch of the addon (pos_config.py:44, :56).
 */
export function isBelgianChartTemplate(chartTemplate: string | null | undefined): boolean {
  return (chartTemplate ?? '').startsWith('be');
}

/**
 * `_get_suffixed_ref_name` (point_of_sale/models/pos_config.py:1422-1427):
 * the plain ref name for the main company, the `_<company_id>` suffix
 * otherwise, including when the main company record does not exist.
 */
export function suffixedRefName(
  refName: string,
  companyId: number,
  mainCompanyId: number | null,
): string {
  if (mainCompanyId !== null && companyId === mainCompanyId) return refName;
  return `${refName}_${companyId}`;
}
