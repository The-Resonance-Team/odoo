// Pure ports of the project search and formatting in project_mail_plugin's
// MailPluginController.
// Source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _search_and_format_projects :37-83
// The ORM search, the SQL join/order/limit, browse and search_count stay in
// the caller: these functions build the domain and arrange already-read rows.

import { andDomains, orDomains, type Domain } from './domain';

export interface ProjectSearchOptions {
  /** `request.env.user.has_group('project.group_project_stages')`. */
  readonly groupProjectStages: boolean;
}

/**
 * `_search_and_format_projects` (:41-48): OR of name ilike for every query,
 * AND is_template = False, and for stage managers AND (no stage OR stage not
 * folded). No query starts from Domain([]) (TRUE), which AND drops.
 */
export function buildProjectSearchDomain(
  queries: readonly string[],
  options: ProjectSearchOptions,
): Domain {
  const nameDomain =
    queries.length > 0 ? orDomains(queries.map((query): Domain => [['name', 'ilike', query]])) : [];
  const parts: Domain[] = [nameDomain, [['is_template', '=', false]]];
  if (options.groupProjectStages) {
    parts.push(orDomains([[['stage_id', '=', false]], [['stage_id.fold', '=', false]]]));
  }
  return andDomains(parts);
}

export interface ProjectSearchCandidate {
  readonly id: bigint;
  readonly name: string;
  /** partner_id.name; null without partner (Odoo False). */
  readonly partnerName: string | null;
  /** company_id.name. */
  readonly companyName: string | null;
  /** stage_id.name; null without stage. */
  readonly stageName: string | null;
  readonly companyId: bigint | null;
  /** The current user is in favorite_user_ids (the SQL LEFT JOIN hit). */
  readonly isFavorite: boolean;
  /** user_id is the current user. */
  readonly isCurrentUser: boolean;
}

/**
 * The SQL order (:59): favorites first, then projects the user is responsible
 * for. SQL leaves ties unordered; the port keeps the input order.
 */
export function compareProjectsForSearch(
  a: ProjectSearchCandidate,
  b: ProjectSearchCandidate,
): number {
  if (a.isFavorite !== b.isFavorite) {
    return a.isFavorite ? -1 : 1;
  }
  if (a.isCurrentUser !== b.isCurrentUser) {
    return a.isCurrentUser ? -1 : 1;
  }
  return 0;
}

/** The SQL LIMIT (:60), applied after the order above. */
export function orderProjectsForSearch(
  projects: readonly ProjectSearchCandidate[],
  limit = 30,
): ProjectSearchCandidate[] {
  return [...projects].sort(compareProjectsForSearch).slice(0, limit);
}

export interface FormattedProject {
  readonly id: bigint;
  readonly name: string;
  readonly partner_name: string | null;
  readonly company_name: string | null;
  readonly stage_name: string | null;
  readonly company_id: bigint | null;
}

/**
 * The values dict (:73-83). Odoo False becomes null. `stage_name` is
 * `group_project_stages and project.stage_id.name`: null when the user has no
 * stage group or the project has no stage.
 */
export function formatProjectSearchRecord(
  project: ProjectSearchCandidate,
  groupProjectStages: boolean,
): FormattedProject {
  return {
    id: project.id,
    name: project.name,
    partner_name: project.partnerName,
    company_name: project.companyName,
    stage_name: groupProjectStages ? project.stageName : null,
    company_id: project.companyId,
  };
}

export interface ProjectSearchResult {
  readonly values: readonly FormattedProject[];
  /** search_count(project_domain): the number of matching projects. */
  readonly count: number;
}

/**
 * The method's return (:73-83) from every project matching the domain and
 * visible to the user. The count is the input length, like search_count; the
 * order and limit only shape the values.
 */
export function buildProjectSearchResult(
  projects: readonly ProjectSearchCandidate[],
  options: ProjectSearchOptions & { readonly limit?: number },
): ProjectSearchResult {
  return {
    values: orderProjectsForSearch(projects, options.limit ?? 30).map((project) =>
      formatProjectSearchRecord(project, options.groupProjectStages),
    ),
    count: projects.length,
  };
}
