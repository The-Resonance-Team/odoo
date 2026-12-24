// Pure ports of the mail_tracking extensions of mail.message.
// Source: odoo-old/addons/mail_tracking/models/mail_message.py
//   copy_data :33-43
//   create :45-52
//   _create_tracking_data :54-70
//   _filter_empty :72-78
// The ORM reads and writes stay in the caller; this module only plans them.

import type { EmptyMessageValues } from '@odoo/addon-mail';
import { isEmptyMessage } from '@odoo/addon-mail';

/** A mail.message x2many command: [operation, id or 0, values?]. */
export type MessageCommand = readonly unknown[];

/** A [0, id, values] command; Odoo only checks the length and the operation. */
export type TrackingValueCreateCommand = readonly [0, number, Readonly<Record<string, unknown>>];

/**
 * The display-only keys _create_tracking_data drops from a create command
 * (mail_message.py:60-61).
 */
export const TRACKING_VALUE_INPUT_ONLY_KEYS = [
  'field_name',
  'field_label',
  'field_type',
  'new_value',
  'old_value',
  'company_name',
] as const;

export interface TrackingValueCreate extends Readonly<Record<string, unknown>> {
  readonly mail_message_id: number;
}

export interface MessageTrackingCommands {
  /** mail.message id. */
  readonly messageId: number;
  /** values['tracking_value_ids']; a falsey value is empty. */
  readonly commands?: readonly MessageCommand[] | null;
}

export interface TrackingValueWrite {
  readonly messageId: number;
  readonly commands: readonly MessageCommand[];
}

export interface TrackingCommandPlan {
  /** mail.tracking.value sudo().create() values, in message then command order. */
  readonly creates: readonly TrackingValueCreate[];
  /** message.write({'tracking_value_ids': commands}) in message order. */
  readonly writes: readonly TrackingValueWrite[];
}

/** len(cmd) == 3 and cmd[0] == 0, as at mail_message.py:59-60. */
export function isTrackingValueCreateCommand(
  command: MessageCommand,
): command is TrackingValueCreateCommand {
  return command.length === 3 && command[0] === 0;
}

/**
 * _create_tracking_data (mail_message.py:54-70): every [0, _, values] command
 * becomes a mail.tracking.value create for its message, after dropping the
 * display-only keys and setting mail_message_id; the other commands are
 * written back on the message. Only len == 3 and cmd[0] == 0 are checked, as
 * in Odoo, so [0, other_id, values] is still a create.
 */
export function planTrackingData(
  messages: readonly MessageTrackingCommands[],
): TrackingCommandPlan {
  const creates: TrackingValueCreate[] = [];
  const writes: TrackingValueWrite[] = [];
  for (const message of messages) {
    const commands = message.commands ?? [];
    if (commands.length === 0) {
      continue;
    }
    for (const command of commands) {
      if (!isTrackingValueCreateCommand(command)) {
        continue;
      }
      const trackingValues: Record<string, unknown> = { ...command[2] };
      for (const key of TRACKING_VALUE_INPUT_ONLY_KEYS) {
        delete trackingValues[key];
      }
      trackingValues.mail_message_id = message.messageId;
      creates.push(trackingValues as TrackingValueCreate);
    }
    const otherCommands = commands.filter((command) => !isTrackingValueCreateCommand(command));
    if (otherCommands.length > 0) {
      writes.push({ messageId: message.messageId, commands: otherCommands });
    }
  }
  return { creates, writes };
}

export interface MessageCreateValues {
  readonly [key: string]: unknown;
  /** The tracking_value_ids commands, popped before the mail.message create. */
  readonly tracking_value_ids?: readonly MessageCommand[] | null;
}

export interface MessageCreatePlan {
  /** The message values without tracking_value_ids, in input order. */
  readonly values: readonly Readonly<Record<string, unknown>>[];
  /** tracking_value_ids per message; a missing or falsey value is empty. */
  readonly trackingCommands: readonly (readonly MessageCommand[])[];
}

/**
 * create (mail_message.py:45-52): tracking_value_ids are popped from every
 * values dict before the mail.message create and handed to
 * _create_tracking_data afterwards, in the same order.
 */
export function planMessageCreate(valuesList: readonly MessageCreateValues[]): MessageCreatePlan {
  const values: Record<string, unknown>[] = [];
  const trackingCommands: (readonly MessageCommand[])[] = [];
  for (const messageValues of valuesList) {
    const { tracking_value_ids: trackingValueIds, ...rest } = messageValues;
    values.push(rest);
    trackingCommands.push(trackingValueIds ?? []);
  }
  return { values, trackingCommands };
}

export const MESSAGE_COPY_TRACKING_ERROR =
  'You cannot change message type while copying a message that contains tracking values.';

export interface MessageCopyTrackingValues {
  /**
   * default['message_type'] of the copy: omit when the key is absent, null
   * for Odoo None. Any value other than 'tracking' counts as a type change.
   */
  readonly defaultMessageType?: string | null;
  /** record.sudo().tracking_value_ids is truthy. */
  readonly hasTrackingValues: boolean;
  /** record.sudo().tracking_value_ids.copy_data(). */
  readonly trackingValues: readonly Readonly<Record<string, unknown>>[];
}

export interface MessageCopyTrackingPlan {
  /** The UserError message, or null when the copy is allowed. */
  readonly error: string | null;
  /** vals['tracking_value_ids'] = [(0, 0, tracking_vals), ...]. */
  readonly trackingValueIds: readonly (readonly [0, 0, Readonly<Record<string, unknown>>])[];
}

/**
 * copy_data (mail_message.py:33-43): copying a message that has tracking
 * values to another message_type is refused; the tracking values are always
 * copied as create commands. super().copy_data and the writes stay in the
 * caller.
 */
export function planMessageCopyTracking(
  values: MessageCopyTrackingValues,
): MessageCopyTrackingPlan {
  const changesMessageType =
    values.defaultMessageType !== undefined && values.defaultMessageType !== 'tracking';
  return {
    error: changesMessageType && values.hasTrackingValues ? MESSAGE_COPY_TRACKING_ERROR : null,
    trackingValueIds: values.trackingValues.map(
      (trackingValues) => [0, 0, trackingValues] as const,
    ),
  };
}

export interface EmptyTrackingMessage {
  readonly id: number;
  /** The mail.message values isEmptyMessage reads. */
  readonly emptyValues: EmptyMessageValues;
  /** mail.message.tracking_value_ids is truthy. */
  readonly hasTrackingValues: boolean;
}

/**
 * _filter_empty (mail_message.py:72-78): the mail.message empty check
 * (@odoo/addon-mail isEmptyMessage) minus the messages that carry tracking
 * values. The recordset subtraction and the search stay in the caller.
 */
export function filterEmptyMessagesWithoutTracking(
  messages: readonly EmptyTrackingMessage[],
): readonly number[] {
  return messages
    .filter((message) => isEmptyMessage(message.emptyValues) && !message.hasTrackingValues)
    .map((message) => message.id);
}
