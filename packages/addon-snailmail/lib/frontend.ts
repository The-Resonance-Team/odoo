// Pure ports of the Snailmail JavaScript getters.
// Source: odoo-old/addons/snailmail/static/src (pinned 67611077d3ee):
// - core/notification_model_patch.js:7-76
// - core/failure_model_patch.js:6-23
// - messaging_menu/messaging_menu_patch.js:7-35
// Component registration, QWeb templates, the browser services and the _t
// translation stay in the caller; the English source strings are returned.

import type { Domain } from './domain';

export const SNAILMAIL_FAILURE_ICON_SRC = '/snailmail/static/img/snailmail_failure.png';

/** notification_model_patch.js:7-12; the base icon is the fallback. */
export function computeNotificationIcon(notificationType: string, fallback: string): string {
  return notificationType === 'snail' ? 'send' : fallback;
}

export interface NotificationStatusIconValues {
  readonly notificationType: string;
  readonly notificationStatus?: string | null;
  readonly fallback: string;
}

/** notification_model_patch.js:14-29. */
export function computeNotificationStatusIcon(values: NotificationStatusIconValues): string {
  if (values.notificationType !== 'snail') {
    return values.fallback;
  }
  switch (values.notificationStatus) {
    case 'process':
      return 'local_shipping';
    case 'sent':
      return 'check';
    case 'ready':
      return 'schedule';
    case 'canceled':
      return 'delete';
    default:
      return 'priority_high';
  }
}

/**
 * notification_model_patch.js:31-35. The source patch does not look at the
 * notification type, so neither does the port: these statuses are red for
 * every notification.
 */
export function computeNotificationStatusIconClass(notificationStatus?: string | null): string {
  return notificationStatus === 'sent' ||
    notificationStatus === 'ready' ||
    notificationStatus === 'canceled'
    ? 'text-danger'
    : '';
}

const FAILURE_MESSAGE_BY_TYPE: Readonly<Record<string, string>> = {
  sn_credit: 'Insufficient Credits',
  sn_trial: 'No IAP Credits',
  sn_price: 'Country Not Supported',
  sn_fields: 'Missing Required Fields',
  sn_format: 'Format Error',
  sn_error: 'Unknown Error',
  sn_undeliverable: 'Letter Undeliverable',
};

/** notification_model_patch.js:37-55; the base failure message is the fallback. */
export function computeNotificationFailureMessage(
  failureType?: string | null,
  fallback = '',
): string {
  return (failureType && FAILURE_MESSAGE_BY_TYPE[failureType]) || fallback;
}

export interface NotificationStatusTitleValues {
  readonly notificationType: string;
  readonly notificationStatus?: string | null;
  readonly fallback: string;
}

/** notification_model_patch.js:57-75. */
export function computeNotificationStatusTitle(values: NotificationStatusTitleValues): string {
  if (values.notificationType !== 'snail') {
    return values.fallback;
  }
  switch (values.notificationStatus) {
    case 'process':
      return 'Dispatched';
    case 'sent':
      return 'Sent';
    case 'ready':
      return 'Awaiting Dispatch';
    case 'canceled':
      return 'Cancelled';
    case 'bounce':
      return 'Bounced';
    default:
      return 'Error';
  }
}

/** failure_model_patch.js:6-10; failure.type is "snail". */
export function computeFailureIconSrc(failureType: string, fallback: string): string {
  return failureType === 'snail' ? SNAILMAIL_FAILURE_ICON_SRC : fallback;
}

export interface FailureBodyValues {
  /** failure.type. */
  readonly failureType: string;
  readonly notificationCount: number;
  /** Whether lastMessage has a thread, whose display name is then used. */
  readonly lastMessageHasThread: boolean;
  readonly threadDisplayName?: string | null;
  readonly fallback: string;
}

/** failure_model_patch.js:12-22. */
export function computeFailureBody(values: FailureBodyValues): string {
  if (values.failureType !== 'snail') {
    return values.fallback;
  }
  if (values.notificationCount === 1 && values.lastMessageHasThread) {
    return `An error occurred when sending a letter with Snailmail on “${values.threadDisplayName ?? ''}”`;
  }
  return 'An error occurred when sending a letter with Snailmail.';
}

export interface FailureNotificationNameValues {
  /** failure.type. */
  readonly failureType: string;
  readonly modelName: string;
  readonly fallback: string;
}

/** messaging_menu_patch.js:29-34. */
export function computeFailureNotificationName(values: FailureNotificationNameValues): string {
  return values.failureType === 'snail'
    ? `Snailmail Failure: ${values.modelName}`
    : values.fallback;
}

export interface FailureViewAction {
  readonly name: 'Snailmail Failures';
  readonly type: 'ir.actions.act_window';
  readonly viewMode: 'kanban,list,form';
  readonly views: readonly (readonly [false, string])[];
  readonly target: 'current';
  readonly resModel: string;
  readonly domain: Domain;
}

/**
 * openFailureView (messaging_menu_patch.js:7-27): the action opened for a
 * snail failure. The new-window option stays with the caller.
 */
export function buildFailureViewAction(resModel: string): FailureViewAction {
  return {
    name: 'Snailmail Failures',
    type: 'ir.actions.act_window',
    viewMode: 'kanban,list,form',
    views: [
      [false, 'kanban'],
      [false, 'list'],
      [false, 'form'],
    ] as const,
    target: 'current',
    resModel,
    domain: [['message_ids.snailmail_error', '=', true]],
  };
}
