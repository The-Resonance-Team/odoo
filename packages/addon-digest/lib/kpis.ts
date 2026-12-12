// Pure ports of the digest.digest KPI helpers.
// Source: odoo-old/addons/digest/models/digest.py (pinned 67611077d3ee):
//   _compute_kpis            :282-364
//   _calculate_kpi           :449-490
//   _get_company_field       :492-494
//   _get_all_kpi_fields      :496-499
//   _get_kpi_custom_settings :501-532
// The ORM read_group, searches and the mail rendering stay in the caller.

import type { Domain } from '@odoo/addon-mail';

import { KPI_FIELD_PREFIXES } from './digest';

export const ODOO_ICONS_CDN_URL = 'https://download.odoocdn.com/icons';

/** base overrides its icon (:21). */
export const OVERRIDDEN_ICON_BY_MODULE: Readonly<Record<string, string>> = {
  base: '/base/static/description/settings.png',
};

export interface KpiField {
  readonly name: string;
  readonly type: string;
}

/**
 * _get_all_kpi_fields (:496-499): every boolean field whose name starts with a
 * KPI prefix. Studio fields (x_studio_kpi_*) are included; the _value
 * companions are not boolean and are excluded.
 */
export function getAllKpiFields(fields: readonly KpiField[]): readonly string[] {
  return fields
    .filter(
      (field) =>
        field.type === 'boolean' &&
        KPI_FIELD_PREFIXES.some((prefix) => field.name.startsWith(prefix)),
    )
    .map((field) => field.name);
}

export interface KpiMenuIds {
  /** base.menu_administration id. */
  readonly administrationMenuId: bigint;
  /** mail.menu_root_discuss id. */
  readonly discussMenuId: bigint;
}

export interface DigestKpiSettings {
  readonly kpiAction: Readonly<Record<string, string>>;
  readonly kpiModule: Readonly<Record<string, string>>;
  readonly kpiSequence: Readonly<Record<string, number>>;
  readonly isCrossCompany: ReadonlySet<string>;
}

/**
 * _get_kpi_custom_settings (:501-532): the action links, module overrides,
 * display order and cross-company set of the known KPIs. The menu ids come
 * from `env.ref` in Odoo and are injected here.
 */
export function getKpiCustomSettings(menuIds: KpiMenuIds): DigestKpiSettings {
  return {
    kpiAction: {
      kpi_res_users_connected: `base.action_res_users?menu_id=${menuIds.administrationMenuId}`,
      kpi_mail_message_total: `mail.action_discuss?menu_id=${menuIds.discussMenuId}`,
    },
    kpiModule: {
      kpi_mail_message_total: 'mail',
      kpi_res_users_connected: 'base',
    },
    kpiSequence: {
      kpi_mail_message_total: 15500,
      kpi_res_users_connected: 15505,
    },
    isCrossCompany: new Set(['kpi_mail_message_total']),
  };
}

/**
 * The icon URL of _compute_kpis (:311-316): the CDN URL plus the base
 * override, else the module icon, else the base icon. `moduleIconPath` is
 * `modules.module.get_module_icon(moduleName)`, which already resolves the
 * module's manifest icon or its static icon; the port takes it as an input.
 */
export function buildKpiIconUrl(moduleName: string | null, moduleIconPath?: string | null): string {
  const overridden = moduleName ? OVERRIDDEN_ICON_BY_MODULE[moduleName] : undefined;
  const fromModule = moduleName ? moduleIconPath || '/base/static/description/icon.png' : undefined;
  return `${ODOO_ICONS_CDN_URL}${overridden ?? fromModule ?? '/base/static/description/icon.png'}`;
}

/**
 * The KPI sort of _compute_kpis (:318-319): by configured sequence (default
 * 10000000), then by module name (empty when unknown). Python's sort is
 * stable; Array.prototype.sort is stable too.
 */
export function sortKpiFields(
  fieldNames: readonly string[],
  sequence: Readonly<Record<string, number>>,
  moduleByField: Readonly<Record<string, string | null | undefined>>,
): readonly string[] {
  const sequenceOf = (name: string) => sequence[name] ?? 10_000_000;
  const moduleOf = (name: string) => moduleByField[name] ?? '';
  return [...fieldNames].sort((left, right) => {
    const bySequence = sequenceOf(left) - sequenceOf(right);
    if (bySequence !== 0) {
      return bySequence;
    }
    const leftModule = moduleOf(left);
    const rightModule = moduleOf(right);
    return leftModule < rightModule ? -1 : leftModule > rightModule ? 1 : 0;
  });
}

export interface KpiDomainInput {
  readonly dateField: string;
  /** fields.Datetime.to_string of the context start; null when unset (Odoo False). */
  readonly start: string | null;
  readonly end: string | null;
  readonly companyField: string;
  readonly companyIds: readonly bigint[];
  readonly additionalDomain?: Domain | null;
  readonly isCrossCompany: boolean;
}

/**
 * _calculate_kpi (:455-475), the domain: the date window, the companies unless
 * the KPI is cross-company, then the additional domain. The port keeps the
 * additional domain's conditions as siblings of the conjunction; that is an
 * equivalent prefix form of Odoo's flattened DomainAnd.
 */
export function buildKpiDomain(input: KpiDomainInput): Domain {
  let domain: Domain = [
    '&',
    [input.dateField, '>=', input.start],
    [input.dateField, '<', input.end],
  ];
  if (!input.isCrossCompany) {
    domain = ['&', ...domain, [input.companyField, 'in', [...input.companyIds]]];
  }
  if (input.additionalDomain && input.additionalDomain.length > 0) {
    domain = ['&', ...domain, ...input.additionalDomain];
  }
  return domain;
}

export interface KpiReadGroupInput extends KpiDomainInput {
  /** Field to sum; the KPI counts records when absent. */
  readonly sumField?: string | null;
}

export interface KpiReadGroupPlan {
  readonly domain: Domain;
  readonly groupby: readonly string[];
  readonly aggregates: readonly string[];
}

/**
 * _calculate_kpi (:449-490), the read_group call: the domain above, grouped by
 * company unless cross-company, aggregating the requested sum or a count.
 */
export function planKpiReadGroup(input: KpiReadGroupInput): KpiReadGroupPlan {
  return {
    domain: buildKpiDomain(input),
    groupby: input.isCrossCompany ? [] : [input.companyField],
    aggregates: [input.sumField ? `${input.sumField}:sum` : '__count'],
  };
}

export interface KpiGroupRow {
  readonly companyId: bigint;
  readonly value: number;
}

/**
 * _calculate_kpi (:477-490), the value: a cross-company KPI takes the single
 * aggregate row, else the row of the digest company (the current company when
 * the digest has none) and zero when that company has no row.
 */
export function resolveKpiValue(
  rows: readonly KpiGroupRow[],
  companyId: bigint | null,
  currentCompanyId: bigint,
  isCrossCompany: boolean,
): number {
  if (isCrossCompany) {
    return rows[0]?.value ?? 0;
  }
  const valuesPerCompany = new Map<bigint, number>();
  for (const row of rows) {
    valuesPerCompany.set(row.companyId, row.value);
  }
  return valuesPerCompany.get(companyId ?? currentCompanyId) ?? 0;
}

/**
 * _get_company_field (:492-494): users belong to several companies, every
 * other KPI model has one company_id.
 */
export function getCompanyField(model: string): string {
  return model === 'res.users' ? 'company_ids' : 'company_id';
}
