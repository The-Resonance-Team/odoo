// Pure ports of the task search and formatting in project_mail_plugin's
// MailPluginController.
// Source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _search_records          :27-35  (the task domain)
//   _search_and_format_tasks :85-99
// The ORM search, its order/limit SQL and `_filtered_access` stay in the
// caller: these functions arrange already-read rows.

import { orDomains, type Domain } from './domain';

/** The task values `_format_task` reads. */
export interface TaskFormatValues {
  readonly id: bigint;
  readonly name: string;
  /** project_id.name; null without project. */
  readonly projectName: string | null;
  readonly partnerId: bigint | null;
}

/** A task row the search reads. */
export interface SearchableTask extends TaskFormatValues {
  readonly projectId: bigint | null;
  readonly state: string;
}

export interface FormattedTask {
  readonly id: bigint;
  readonly name: string;
  readonly project_name: string | null;
  readonly partner_id: bigint | null;
}

/**
 * `_search_records` (:32): OR of name ilike for every term. No term is the
 * FALSE domain, like `Domain.OR([])`; the parent filters short terms first.
 */
export function buildTaskNameSearchDomain(terms: readonly string[]): Domain {
  return orDomains(terms.map((term): Domain => [['name', 'ilike', term]]));
}

/** The `order='state DESC'` (:90-91): descending lexicographic state. */
export function compareTasksByStateDesc(
  a: { readonly state: string },
  b: { readonly state: string },
): number {
  if (a.state === b.state) {
    return 0;
  }
  return a.state < b.state ? 1 : -1;
}

function orderTasksForSearch(tasks: readonly SearchableTask[], limit: number): SearchableTask[] {
  return [...tasks].sort(compareTasksByStateDesc).slice(0, limit);
}

function filterTasksByProjectAccess(
  tasks: readonly SearchableTask[],
  accessibleProjectIds: readonly bigint[],
): SearchableTask[] {
  const accessible = new Set(accessibleProjectIds);
  return tasks.filter((task) => task.projectId !== null && accessible.has(task.projectId));
}

/** `_format_task` (:181-187): the four fields, with Odoo's key names. */
export function formatTask(task: TaskFormatValues): FormattedTask {
  return {
    id: task.id,
    name: task.name,
    project_name: task.projectName,
    partner_id: task.partnerId,
  };
}

export interface TaskSearchResult {
  readonly values: readonly FormattedTask[];
  /** search_count(domain): every task matching the domain. */
  readonly count: number;
}

/**
 * `_search_and_format_tasks` (:85-99): count every matching task, take the
 * first `limit` in state DESC order, keep those whose project grants read
 * access and format them. `tasks` must be every task matching the domain: the
 * count is its length, while the limit applies before the project filter, as
 * in the source.
 */
export function buildTaskSearchResult(
  tasks: readonly SearchableTask[],
  accessibleProjectIds: readonly bigint[],
  limit = 30,
): TaskSearchResult {
  return {
    values: filterTasksByProjectAccess(orderTasksForSearch(tasks, limit), accessibleProjectIds).map(
      formatTask,
    ),
    count: tasks.length,
  };
}
