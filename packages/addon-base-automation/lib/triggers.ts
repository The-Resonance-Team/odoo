// Pure ports of the trigger tables and hook decisions of Odoo 20
// `base_automation` (base_automation.py, pinned 67611077d3ee).
// Transcribed from:
//   CREATE_TRIGGERS   :81-89
//   WRITE_TRIGGERS    :91-102
//   MAIL_TRIGGERS     :104
//   CREATE_WRITE_SET  :106
//   TIME_TRIGGERS     :108-112
//   trigger selection :172-196
//   _get_actions      :673-683
//   _register_hook    :1025-1055 (which method each trigger patches)
//   make_message_post :990-1014 (mail trigger choice)
// No recordset, ORM, registry or database is involved.

import type { Domain } from './domain';

export type TimeTrigger = 'on_time' | 'on_time_created' | 'on_time_updated';

export type MailTrigger = 'on_message_received' | 'on_message_sent';

export type AutomationTrigger =
  | 'on_stage_set'
  | 'on_user_set'
  | 'on_tag_set'
  | 'on_state_set'
  | 'on_priority_set'
  | 'on_archive'
  | 'on_unarchive'
  | 'on_create'
  | 'on_create_or_write'
  | 'on_write'
  | 'on_unlink'
  | 'on_change'
  | TimeTrigger
  | MailTrigger
  | 'on_webhook';

/** The model methods _register_hook patches for a trigger (:1038-1055). */
export type HookKind =
  | 'create'
  | 'write'
  | 'compute-field-value'
  | 'unlink'
  | 'onchange'
  | 'message-post';

export const CREATE_TRIGGERS: readonly AutomationTrigger[] = [
  'on_create',
  'on_create_or_write',
  'on_priority_set',
  'on_stage_set',
  'on_state_set',
  'on_tag_set',
  'on_user_set',
];

export const WRITE_TRIGGERS: readonly AutomationTrigger[] = [
  'on_write',
  'on_archive',
  'on_unarchive',
  'on_create_or_write',
  'on_priority_set',
  'on_stage_set',
  'on_state_set',
  'on_tag_set',
  'on_user_set',
];

export const MAIL_TRIGGERS: readonly MailTrigger[] = ['on_message_received', 'on_message_sent'];

export const TIME_TRIGGERS: readonly TimeTrigger[] = [
  'on_time',
  'on_time_created',
  'on_time_updated',
];

const CREATE_TRIGGER_SET: ReadonlySet<AutomationTrigger> = new Set(CREATE_TRIGGERS);
const WRITE_TRIGGER_SET: ReadonlySet<AutomationTrigger> = new Set(WRITE_TRIGGERS);
const MAIL_TRIGGER_SET: ReadonlySet<string> = new Set(MAIL_TRIGGERS);
const TIME_TRIGGER_SET: ReadonlySet<string> = new Set(TIME_TRIGGERS);

/** CREATE_WRITE_SET (:106): the triggers that patch create and/or write. */
export const CREATE_WRITE_SET: ReadonlySet<AutomationTrigger> = new Set([
  ...CREATE_TRIGGERS,
  ...WRITE_TRIGGERS,
]);

export function isCreateTrigger(trigger: AutomationTrigger): boolean {
  return CREATE_TRIGGER_SET.has(trigger);
}

export function isWriteTrigger(trigger: AutomationTrigger): boolean {
  return WRITE_TRIGGER_SET.has(trigger);
}

export function isMailTrigger(trigger: string): trigger is MailTrigger {
  return MAIL_TRIGGER_SET.has(trigger);
}

export function isTimeTrigger(trigger: string): trigger is TimeTrigger {
  return TIME_TRIGGER_SET.has(trigger);
}

/**
 * _register_hook (:1025-1055): the hooks a rule installs on its model.
 * A create-write trigger patches create for the create table, write and
 * _compute_field_value for the write table; on_unlink patches unlink;
 * on_change registers one onchange method per on_change field; mail triggers
 * patch message_post only on mail threads. Time and webhook triggers patch
 * nothing (the cron and the webhook controller drive them).
 */
export function hooksForTrigger(
  trigger: AutomationTrigger,
  isMailThread: boolean,
): readonly HookKind[] {
  const hooks: HookKind[] = [];
  if (CREATE_WRITE_SET.has(trigger)) {
    if (isCreateTrigger(trigger)) {
      hooks.push('create');
    }
    if (isWriteTrigger(trigger)) {
      hooks.push('write', 'compute-field-value');
    }
  } else if (trigger === 'on_unlink') {
    hooks.push('unlink');
  } else if (trigger === 'on_change') {
    hooks.push('onchange');
  }
  if (isMailThread && isMailTrigger(trigger)) {
    hooks.push('message-post');
  }
  return hooks;
}

/**
 * _get_actions (:673-683): the search domain for the rules of a model and a
 * trigger set. The caller adds the active_test=True / sudo / context part.
 */
export function getActionsSearchDomain(
  modelName: string,
  triggers: readonly AutomationTrigger[],
): Domain {
  return [
    ['model_name', '=', modelName],
    ['trigger', 'in', triggers],
  ];
}

export interface MessageAuthor {
  readonly hasAuthor: boolean;
  /** message.author_id.partner_share */
  readonly authorIsShared: boolean;
}

/**
 * make_message_post (:1006-1008): a message without an author comes from
 * outside the database, and a shared (portal/public) author is a customer, so
 * both fire on_message_received; an internal author fires on_message_sent.
 */
export function mailTriggerForMessage(author: MessageAuthor): MailTrigger {
  return !author.hasAuthor || author.authorIsShared ? 'on_message_received' : 'on_message_sent';
}

export interface PostedMessage {
  /** "__action_done" is in the environment context. */
  readonly actionDone: boolean;
  /** message.is_internal */
  readonly isInternal: boolean;
  /** message.subtype_id.internal */
  readonly subtypeInternal: boolean;
  readonly messageType: string;
}

const IGNORED_MESSAGE_TYPES: ReadonlySet<string> = new Set([
  'notification',
  'auto_comment',
  'user_notification',
]);

/**
 * make_message_post (:996-1005): automations never run for a message emitted
 * while automations run, for internal messages or subtypes, or for
 * notification/auto-comment/user-notification message types.
 */
export function shouldSkipMessageAutomation(message: PostedMessage): boolean {
  return (
    message.actionDone ||
    message.isInternal ||
    message.subtypeInternal ||
    IGNORED_MESSAGE_TYPES.has(message.messageType)
  );
}
