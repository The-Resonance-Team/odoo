// Pure ports of the iap_mail iap.account notification helpers.
// Source: odoo-old/addons/iap_mail/models/iap_account.py (pinned 67611077d3ee):
// - _send_success_notification  :15-17
// - _send_error_notification    :19-21
// - _send_status_notification   :23-31
// - _send_no_credit_notification :33-39
// Each helper ends in self.env.user._bus_send("iap_notification", params)
// (bus_listener_mixin.py:15-22). The bus delivery is a side effect and is not
// ported: the builders return the params dict, with Odoo's key names, that
// would be sent.

/** iap_notification params for _send_status_notification (:23-31). */
export interface StatusNotificationParams {
  readonly message: string;
  /** The status string: 'success' and 'danger' from the two wrappers. */
  readonly type: string;
  /** Only present when the title is not None; an empty string is kept. */
  readonly title?: string;
}

/** iap_notification params for _send_no_credit_notification (:33-39). */
export interface NoCreditNotificationParams {
  readonly title: string;
  readonly type: 'no_credit';
  /** iap.account.get_credits_url(service_name), resolved by the caller. */
  readonly get_credits_url: string;
}

/**
 * _send_status_notification (iap_account.py:23-31): {message, type: status},
 * plus title when it is not None. Python's check keeps an empty string and
 * drops only None; Odoo False is null here.
 */
export function buildStatusNotification(
  message: string,
  status: string,
  title?: string | null,
): StatusNotificationParams {
  return title === null || title === undefined
    ? { message, type: status }
    : { message, type: status, title };
}

/**
 * _send_success_notification (iap_account.py:15-17): a status notification
 * with the 'success' type.
 */
export function buildSuccessNotification(
  message: string,
  title?: string | null,
): StatusNotificationParams {
  return buildStatusNotification(message, 'success', title);
}

/**
 * _send_error_notification (iap_account.py:19-21): a status notification
 * with the 'danger' type.
 */
export function buildErrorNotification(
  message: string,
  title?: string | null,
): StatusNotificationParams {
  return buildStatusNotification(message, 'danger', title);
}

/**
 * _send_no_credit_notification (iap_account.py:33-39): {title, type:
 * 'no_credit', get_credits_url}. The URL is an HTTP + ORM call
 * (iap.models.iap_account.get_credits_url :288-306), so the caller passes its
 * result.
 */
export function buildNoCreditNotification(
  title: string,
  getCreditsUrl: string,
): NoCreditNotificationParams {
  return { title, type: 'no_credit', get_credits_url: getCreditsUrl };
}
