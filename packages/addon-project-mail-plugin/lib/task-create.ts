// Pure ports of the project_mail_plugin task create endpoint.
// Source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   task_create :143-179
// The HTTP route, the browse/exists reads, partner search or creation, the
// with_company context, the creates and image_data_uri stay in the caller.

import { formatTask, type FormattedTask, type TaskFormatValues } from './task-search';

export type TaskCreateError = 'project_not_found' | 'partner_not_found';

export interface TaskCreateAccessInput {
  /** `request.env['project.project'].browse(project_id).exists()` is truthy. */
  readonly projectExists: boolean;
  /** The request partner_id; null or 0 is empty, like Odoo False. */
  readonly partnerId: bigint | null;
  /** `request.env['res.partner'].browse(partner_id).exists()` is truthy. */
  readonly partnerExists: boolean;
}

/**
 * `task_create` (:147-155): the project is checked first, then the partner
 * only when a partner id was given. Without an id the caller searches or
 * creates the partner.
 */
export function checkTaskCreateAccess(input: TaskCreateAccessInput): TaskCreateError | null {
  if (!input.projectExists) {
    return 'project_not_found';
  }
  const hasPartnerId = input.partnerId !== null && input.partnerId !== 0n;
  if (hasPartnerId && !input.partnerExists) {
    return 'partner_not_found';
  }
  return null;
}

/**
 * `task_create` (:157-158): an empty subject becomes "Task for <partner>".
 * Odoo translates the template (_()); the port returns the source string and
 * the caller translates it.
 */
export function computeTaskCreateSubject(
  emailSubject: string | null | undefined,
  partnerName: string,
): string {
  return emailSubject ? emailSubject : `Task for ${partnerName}`;
}

/** Odoo `Command.link`: the `(4, id)` x2many command. */
export type LinkCommand = readonly [4, bigint];

export interface TaskCreateValuesInput {
  readonly name: string;
  readonly partnerId: bigint;
  readonly description: string;
  readonly projectId: bigint;
  readonly userId: bigint;
}

export interface TaskCreateValues {
  readonly name: string;
  readonly partner_id: bigint;
  readonly description: string;
  readonly project_id: bigint;
  readonly user_ids: readonly LinkCommand[];
}

/**
 * The create values (:160-166). `with_company(partner.company_id)` is a
 * context, so the caller applies it.
 */
export function buildTaskCreateValues(input: TaskCreateValuesInput): TaskCreateValues {
  return {
    name: input.name,
    partner_id: input.partnerId,
    description: input.description,
    project_id: input.projectId,
    user_ids: [[4, input.userId]],
  };
}

export interface AttachmentInput {
  /** The addin filename; empty or null falls back to 'attachment'. */
  readonly name: string | null;
  /** The raw value sent to ir.attachment.raw. */
  readonly content: string;
}

export interface AttachmentValues {
  readonly name: string;
  readonly raw: string;
  readonly res_model: string;
  readonly res_id: bigint;
}

/**
 * The ir.attachment create values (:168-174): one dict per attachment, named
 * 'attachment' when the addin sends no name.
 */
export function buildAttachmentValues(
  attachments: readonly AttachmentInput[] | null | undefined,
  resModel: string,
  resId: bigint,
): AttachmentValues[] {
  if (!attachments || attachments.length === 0) {
    return [];
  }
  return attachments.map((attachment) => ({
    name: attachment.name || 'attachment',
    raw: attachment.content,
    res_model: resModel,
    res_id: resId,
  }));
}

export interface TaskCreateResult extends FormattedTask {
  readonly partner_image: string;
}

/**
 * The response (:176-179): the formatted task plus the partner image data URI.
 * formatTask already carries partner_id, so Odoo's extra
 * `values['partner_id'] = task.partner_id.id` adds nothing. Odoo computes
 * partner_image with image_data_uri(partner.avatar_128); the avatar and the
 * URI are the caller's.
 */
export function buildTaskCreateResult(
  task: TaskFormatValues,
  partnerImage: string,
): TaskCreateResult {
  return { ...formatTask(task), partner_image: partnerImage };
}
