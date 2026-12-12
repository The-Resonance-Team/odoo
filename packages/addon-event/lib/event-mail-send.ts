// Pure ports of event.mail sending decisions and the scheduler search.
// Source: odoo-old/addons/event/models/event_mail.py (pinned 67611077d3ee)
//   _filter_template_ref   :324-353
//   _send_mail             :355-381
//   schedule_communications :464-475
// The logging, the composer creation, the mail sending and the DML stay in
// the caller.

import type { Domain } from './domain';
import type { NotificationType } from './mail-scheduler';

export interface TemplateRef {
  readonly model: string;
  readonly id: number;
  readonly name: string;
  /** `template.exists()`: the referenced record is still there. */
  readonly exists: boolean;
}

export interface TemplateRefScheduler {
  readonly id: number;
  readonly notificationType: NotificationType;
  readonly eventName: string;
  readonly eventId: number;
  readonly templateRef: TemplateRef;
}

export interface TemplateRefFilterResult {
  /** Schedulers left in the recordset (:353). */
  readonly keptIds: number[];
  /** Template model mismatch (:347-352), with Odoo's warning text. */
  readonly invalid: { readonly id: number; readonly message: string }[];
  /** Template removed (:341-346), with Odoo's warning text. */
  readonly missing: { readonly id: number; readonly message: string }[];
}

/**
 * `_filter_template_ref` (:324-353): schedulers whose template reference is
 * gone are missing, ones pointing at another model are invalid, the rest are
 * kept. Odoo reuses the loop's last `tpl_model` in the warnings; the port
 * builds each message from its own scheduler.
 */
export function filterTemplateRef(
  schedulers: readonly TemplateRefScheduler[],
): TemplateRefFilterResult {
  const keptIds: number[] = [];
  const invalid: { id: number; message: string }[] = [];
  const missing: { id: number; message: string }[] = [];
  const models: Record<NotificationType, string> = { mail: 'mail.template' };
  for (const scheduler of schedulers) {
    const tplModel = models[scheduler.notificationType];
    const template = scheduler.templateRef;
    if (template.model !== tplModel) {
      invalid.push({
        id: scheduler.id,
        message:
          `Cannot process scheduler ${scheduler.id} (event ${scheduler.eventName} - ID ${scheduler.eventId}) ` +
          `as it refers to invalid template ${template.name} (ID ${template.id}) (${template.model} instead of ${tplModel})`,
      });
    } else if (!template.exists) {
      missing.push({
        id: scheduler.id,
        message:
          `Cannot process scheduler ${scheduler.id} (event ${scheduler.eventName} - ID ${scheduler.eventId}) ` +
          `as it refers to non-existent ${tplModel} (ID ${template.id})`,
      });
    } else {
      keptIds.push(scheduler.id);
    }
  }
  return { keptIds, invalid, missing };
}

export interface MailAuthorCandidate {
  readonly partnerId: number;
  /** Null or empty for Odoo's False. */
  readonly email: string | null;
}

export interface MailAuthorInput {
  readonly organizer: MailAuthorCandidate | null;
  readonly company: MailAuthorCandidate;
  readonly user: MailAuthorCandidate;
  readonly rootPartnerId: number;
}

export type MailAuthorSource = 'organizer' | 'company' | 'user' | 'root';

export interface MailAuthor {
  readonly source: MailAuthorSource;
  readonly partnerId: number;
}

/**
 * `_send_mail` author selection (:357-364): organizer, then company, then
 * user, then the root partner.
 */
export function selectMailAuthor(input: MailAuthorInput): MailAuthor {
  if (input.organizer?.email) {
    return { source: 'organizer', partnerId: input.organizer.partnerId };
  }
  if (input.company.email) {
    return { source: 'company', partnerId: input.company.partnerId };
  }
  if (input.user.email) {
    return { source: 'user', partnerId: input.user.partnerId };
  }
  return { source: 'root', partnerId: input.rootPartnerId };
}

export interface ComposerValuesInput {
  readonly registrationModel: string;
  readonly registrationIds: readonly number[];
  readonly templateId: number;
  readonly authorId: number;
  /** `template_ref.email_from`; empty falls back to the author. */
  readonly templateEmailFrom: string | null;
  readonly authorEmailFormatted: string;
}

export interface ComposerValues {
  readonly compositionMode: 'mass_mail';
  readonly forceSend: false;
  readonly model: string;
  readonly resIds: readonly number[];
  readonly templateId: number;
  readonly authorId: number;
  readonly emailFrom: string;
}

/** `_send_mail` composer values (:366-377). */
export function computeComposerValues(input: ComposerValuesInput): ComposerValues {
  return {
    compositionMode: 'mass_mail',
    forceSend: false,
    model: input.registrationModel,
    resIds: input.registrationIds,
    templateId: input.templateId,
    authorId: input.authorId,
    emailFrom: input.templateEmailFrom || input.authorEmailFormatted,
  };
}

/**
 * `schedule_communications` search domain (:465-475): active, not cancelled,
 * due, not done, and for after_sub only while the event is not over. Odoo
 * reads `fields.Datetime.now()` for the due date and `cr.now()` for the end;
 * the port takes one now.
 */
export function computeScheduleCommunicationsDomain(now: Date): Domain {
  return [
    ['event_id.active', '=', true],
    ['event_id.kanban_state', '!=', 'cancel'],
    ['scheduled_date', '<=', now],
    ['mail_done', '=', false],
    '|',
    ['interval_type', '!=', 'after_sub'],
    ['event_id.date_end', '>', now],
  ];
}
