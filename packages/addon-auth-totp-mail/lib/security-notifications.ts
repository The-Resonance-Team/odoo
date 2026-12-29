// Pure ports of the auth_totp_mail security notifications.
// Source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee): write :21-38, _notify_security_new_connection :50-67,
// _notify_security_setting_update_prepare_values :69-78; and
// models/auth_totp_device.py: unlink :10-22, _classify_by_user :24-29.
// Sending mail, recordset loops and the user language stay with the caller.

export interface SecurityUpdateContent {
  readonly subject: string;
  readonly content: string;
}

export interface SecurityUpdateNotification extends SecurityUpdateContent {
  readonly suggest2fa: boolean;
}

export const SECURITY_UPDATE_2FA_ACTIVATED: SecurityUpdateContent = {
  subject: 'Security Update: 2FA Activated',
  content: 'Two-factor authentication has been activated on your account',
};

export const SECURITY_UPDATE_2FA_DEACTIVATED: SecurityUpdateContent = {
  subject: 'Security Update: 2FA Deactivated',
  content: 'Two-factor authentication has been deactivated on your account',
};

export const SECURITY_UPDATE_NEW_CONNECTION: SecurityUpdateContent = {
  subject: 'New Connection to your Account',
  content: 'A new device was used to sign in to your account.',
};

export const SECURITY_UPDATE_DEVICE_REMOVED_SUBJECT = 'Security Update: Device Removed';

export interface TotpSecretValues {
  readonly totp_secret?: string | null;
  /** Any other field of the ORM write values; they do not affect the notification. */
  readonly [field: string]: unknown;
}

/**
 * write (:21-38): only a write that carries totp_secret notifies, a truthy
 * secret means activation and a falsy one deactivation; neither suggests 2FA.
 */
export function securityUpdateForTotpSecret(
  vals: TotpSecretValues,
): SecurityUpdateNotification | null {
  if (!Object.hasOwn(vals, 'totp_secret')) {
    return null;
  }
  const update = vals.totp_secret ? SECURITY_UPDATE_2FA_ACTIVATED : SECURITY_UPDATE_2FA_DEACTIVATED;
  return { ...update, suggest2fa: false };
}

/**
 * _notify_security_setting_update_prepare_values (:69-78): the 2FA suggestion
 * survives only when requested and the account does not already have TOTP.
 */
export function computeSuggest2fa(suggest2fa: boolean, totpEnabled: boolean): boolean {
  return suggest2fa && !totpEnabled;
}

export interface NewConnectionInput {
  /** Whether an HTTP request exists (the decision needs cookies and user data). */
  readonly hasRequest: boolean;
  readonly email?: string | null;
  readonly mfaType?: string | null;
  /** Whether the td_id cookie is a trusted device of the user. */
  readonly trustedDevice?: boolean;
}

/**
 * _notify_security_new_connection (:50-67): alert only with a request, an
 * e-mail, an MFA type, and for a device that is not trusted.
 */
export function shouldNotifyNewConnection(input: NewConnectionInput): boolean {
  return input.hasRequest && Boolean(input.email) && Boolean(input.mfaType) && !input.trustedDevice;
}

export interface DeviceRef {
  readonly userId: number;
  readonly name: string;
}

export interface UserDevices {
  readonly userId: number;
  readonly devices: DeviceRef[];
}

/**
 * _classify_by_user (auth_totp_device.py:24-29): devices grouped by user, in
 * first-appearance order like the defaultdict the source iterates.
 */
export function classifyDevicesByUser(devices: readonly DeviceRef[]): UserDevices[] {
  const byUser = new Map<number, DeviceRef[]>();
  for (const device of devices) {
    const list = byUser.get(device.userId);
    if (list) {
      list.push(device);
    } else {
      byUser.set(device.userId, [device]);
    }
  }
  return [...byUser].map(([userId, userDevices]) => ({ userId, devices: userDevices }));
}

/** unlink (:10-22): the notification sent to each user whose device was removed. */
export function deviceRemovedContent(deviceNames: readonly string[]): SecurityUpdateContent {
  return {
    subject: SECURITY_UPDATE_DEVICE_REMOVED_SUBJECT,
    content: `A trusted device has just been removed from your account: ${deviceNames.join(', ')}`,
  };
}
