// Pure ports of the project_mail_plugin contact-data extension.
// Source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _get_contact_data :101-127
// The has_access checks, the ORM search and the HTTP layer stay in the caller.

import { CLOSED_TASK_STATES } from '@odoo/addon-project';

import type { Domain } from './domain';
import { buildTaskSearchResult, type FormattedTask, type SearchableTask } from './task-search';

/**
 * `_get_contact_data` (:121-124): the partner's tasks that are not done or
 * canceled. Odoo writes the state tuple as a plain list value.
 */
export function buildContactTaskDomain(partnerId: bigint): Domain {
  return [
    ['state', 'not in', [...CLOSED_TASK_STATES]],
    ['partner_id', '=', partnerId],
  ];
}

export interface ContactDataInput {
  /** `request.env['project.task'].has_access('create')`. */
  readonly canCreateTask: boolean;
  /** The contact's partner id; null or 0 is no partner, like Odoo False. */
  readonly partnerId: bigint | null;
  /** `request.env['project.project'].has_access('create')`. */
  readonly canCreateProject: boolean;
  /** Every task matching buildContactTaskDomain; ignored without partner. */
  readonly partnerTasks?: readonly SearchableTask[];
  /** Project ids that grant read access, from the limited tasks. */
  readonly accessibleProjectIds?: readonly bigint[];
  readonly taskLimit?: number;
}

/**
 * The keys `_get_contact_data` adds to the parent contact values. An absent
 * key means the parent value is unchanged.
 */
export interface ContactDataExtension {
  readonly tasks?: readonly FormattedTask[];
  readonly task_count?: number;
  readonly can_create_project?: boolean;
}

/**
 * `_get_contact_data` (:112-127): without task create access the contact
 * values are unchanged ({}). Otherwise a partner gets its open tasks, and no
 * partner gets empty tasks; can_create_project is always added in that case.
 */
export function computeContactDataExtension(input: ContactDataInput): ContactDataExtension {
  if (!input.canCreateTask) {
    return {};
  }
  if (input.partnerId === null || input.partnerId === 0n) {
    return { tasks: [], task_count: 0, can_create_project: input.canCreateProject };
  }
  const result = buildTaskSearchResult(
    input.partnerTasks ?? [],
    input.accessibleProjectIds ?? [],
    input.taskLimit ?? 30,
  );
  return {
    tasks: result.values,
    task_count: result.count,
    can_create_project: input.canCreateProject,
  };
}
