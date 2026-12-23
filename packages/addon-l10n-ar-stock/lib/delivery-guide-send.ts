/**
 * Pure ports of the delivery guide sending in
 * l10n_ar_stock/models/stock_picking.py: validation categories, error text,
 * the notification payloads and the queued-send plans.
 */

import { formatRecordNames } from './names';
import type { PickingRef } from './types';

/** Pickings grouped by `_l10n_ar_validate_send_delivery_guide` (107-126). */
export interface DeliveryGuideSendCategories {
  readonly noDocType: readonly PickingRef[];
  readonly noNumber: readonly PickingRef[];
  readonly noEmail: readonly PickingRef[];
  readonly alreadyQueued: readonly PickingRef[];
  /** `no_doc_type + no_number + no_email`, in that recordset concatenation order. */
  readonly allErrors: readonly PickingRef[];
}

/**
 * The classification of `_l10n_ar_validate_send_delivery_guide`
 * (stock_picking.py:109-118): one if/elif chain, so a picking lands in the
 * first failing category only.
 */
export function categorizeDeliveryGuideSend(
  pickings: readonly PickingRef[],
): DeliveryGuideSendCategories {
  const noDocType: PickingRef[] = [];
  const noNumber: PickingRef[] = [];
  const noEmail: PickingRef[] = [];
  const alreadyQueued: PickingRef[] = [];
  for (const picking of pickings) {
    if (!picking.pickingType.documentTypeId) noDocType.push(picking);
    else if (!picking.deliveryGuideNumber) noNumber.push(picking);
    else if (!picking.partnerEmail) noEmail.push(picking);
    else if (picking.cronUserId) alreadyQueued.push(picking);
  }
  return {
    noDocType,
    noNumber,
    noEmail,
    alreadyQueued,
    allErrors: [...noDocType, ...noNumber, ...noEmail],
  };
}

/**
 * The four bullet errors (stock_picking.py:127-135), in Odoo's order. Odoo
 * raises them in the synchronous path; the queued cron path uses only the
 * categories.
 */
export function deliveryGuideSendErrors(categories: DeliveryGuideSendCategories): string[] {
  const errors: string[] = [];
  if (categories.noDocType.length) {
    errors.push(
      `- The operation types on the deliveries are not configured for delivery guides: ${formatRecordNames(categories.noDocType.map((picking) => picking.name))}.`,
    );
  }
  if (categories.noNumber.length) {
    errors.push(
      `- No delivery guide has been generated yet for the following deliveries: ${formatRecordNames(categories.noNumber.map((picking) => picking.name))}.`,
    );
  }
  if (categories.noEmail.length) {
    errors.push(
      `- The contacts on the following deliveries have no email address: ${formatRecordNames(categories.noEmail.map((picking) => picking.name))}.`,
    );
  }
  if (categories.alreadyQueued.length) {
    errors.push(
      `- The following deliveries are already queued for sending: ${formatRecordNames(categories.alreadyQueued.map((picking) => picking.name))}.`,
    );
  }
  return errors;
}

/**
 * The UserError message of a send (stock_picking.py:136-137), or null when
 * Odoo does not raise.
 */
export function deliveryGuideSendErrorMessage(errors: readonly string[]): string | null {
  if (!errors.length) return null;
  return `Cannot send delivery guides for the following transfers:\n${errors.join('\n')}`;
}

/** The client action Odoo returns after queueing a send (96-105). */
export interface ProcessingDeliveryGuidesAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'info';
    readonly title: string;
    readonly message: string;
    readonly next: { readonly type: 'ir.actions.act_window_close' };
  };
}

/** The display_notification action of a queued send (stock_picking.py:96-105). */
export function processingDeliveryGuidesAction(): ProcessingDeliveryGuidesAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'info',
      title: 'Processing Delivery Guides',
      message: 'Delivery guides are being sent in the background.',
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}

/** The bus channel the cron notifications use (`user._bus_send` argument). */
export const ACCOUNT_NOTIFICATION_CHANNEL = 'account_notification';

/** The action button of a bus notification. */
export interface AccountNotificationActionButton {
  readonly name: string;
  readonly action_name: string;
  readonly model: 'stock.picking';
  readonly res_ids: readonly number[];
}

/** The payload `user._bus_send('account_notification', payload)` carries. */
export interface AccountNotification {
  readonly type: 'warning' | 'success';
  readonly title: string;
  readonly message: string;
  readonly action_button: AccountNotificationActionButton;
}

/**
 * The warning payload of `_l10n_ar_handle_cron_failures`
 * (stock_picking.py:210-226) for one user's failed pickings.
 */
export function deliveryGuideSendFailedNotification(
  pickingNames: readonly string[],
  pickingIds: readonly number[],
): AccountNotification {
  return {
    type: 'warning',
    title: 'Delivery Guide Send Failed',
    message: `The following Delivery Guides could not be sent due to validation errors:\n${pickingNames.join('\n')}`,
    action_button: {
      name: 'Open',
      action_name: 'Failed Delivery Guides',
      model: 'stock.picking',
      res_ids: pickingIds,
    },
  };
}

/**
 * The success payload of `_cron_l10n_ar_send_delivery_guide`
 * (stock_picking.py:255-268) for one user's sent pickings.
 */
export function deliveryGuidesSentNotification(pickingIds: readonly number[]): AccountNotification {
  return {
    type: 'success',
    title: 'Delivery Guides Sent',
    message: 'The following Delivery Guide emails have been sent successfully.',
    action_button: {
      name: 'Open',
      action_name: 'Sent Delivery Guides',
      model: 'stock.picking',
      res_ids: pickingIds,
    },
  };
}

/** The failure categories the cron dequeues, in Odoo's dict order. */
export type DeliveryGuideCronErrorKey = 'noDocType' | 'noNumber' | 'noEmail';

/** The chatter messages `_l10n_ar_handle_cron_failures` posts (201-205). */
export const DELIVERY_GUIDE_CRON_FAILURE_MESSAGES: Readonly<
  Record<DeliveryGuideCronErrorKey, string>
> = {
  noDocType:
    'Delivery guide could not be sent: the operation type is not configured for delivery guides.',
  noNumber: 'Delivery guide could not be sent: no delivery guide number has been generated.',
  noEmail: 'Delivery guide could not be sent: the contact has no email address.',
};

/** One chatter post the cron failure handler makes. */
export interface CronFailureChatterPost {
  readonly picking: PickingRef;
  readonly message: string;
}

/**
 * The chatter posts of `_l10n_ar_handle_cron_failures` (stock_picking.py:206-208):
 * for each error category in dict order, each picking in recordset order.
 */
export function cronFailureChatterPosts(
  categories: Pick<DeliveryGuideSendCategories, DeliveryGuideCronErrorKey>,
): CronFailureChatterPost[] {
  const posts: CronFailureChatterPost[] = [];
  for (const key of ['noDocType', 'noNumber', 'noEmail'] as const) {
    for (const picking of categories[key]) {
      posts.push({ picking, message: DELIVERY_GUIDE_CRON_FAILURE_MESSAGES[key] });
    }
  }
  return posts;
}
