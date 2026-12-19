// test_ldap_connection (res_company_ldap.py:293-377): the notification
// actions returned for each connection outcome.

export interface LdapConnectionRef {
  readonly server: string;
  readonly port: number;
  /** `self.ldap_binddn`: a char field value, False when unset. */
  readonly bindDn: string | false | null | undefined;
}

export type LdapConnectionTestOutcome =
  | { readonly kind: 'success' }
  | { readonly kind: 'server-down' }
  | { readonly kind: 'invalid-credentials' }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'ldap-error'; readonly error: string };

export interface LdapNotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'success' | 'danger';
    readonly title: string;
    readonly message: string;
    readonly sticky: false;
  };
}

/** Python's str() of the interpolated field values (False and None included). */
function pythonDisplay(value: string | false | null | undefined): string {
  if (value === false) {
    return 'False';
  }
  if (value === null || value === undefined) {
    return 'None';
  }
  return value;
}

function notification(
  type: 'success' | 'danger',
  title: string,
  message: string,
): LdapNotificationAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: { type, title, message, sticky: false },
  };
}

/**
 * test_ldap_connection (res_company_ldap.py:310-377): the exact notification
 * action for a successful bind, an unreachable server, invalid credentials,
 * a timeout, or any other LDAP error. The exception classes are python-ldap's
 * and are caught in that order; the outcome already encodes which one.
 */
export function ldapConnectionTestNotification(
  ref: LdapConnectionRef,
  outcome: LdapConnectionTestOutcome,
): LdapNotificationAction {
  switch (outcome.kind) {
    case 'success':
      return notification(
        'success',
        'Connection Test Successful!',
        `Successfully connected to LDAP server at ${ref.server}:${ref.port}`,
      );
    case 'server-down':
      return notification(
        'danger',
        'Connection Test Failed!',
        `Cannot contact LDAP server at ${ref.server}:${ref.port}`,
      );
    case 'invalid-credentials':
      return notification(
        'danger',
        'Connection Test Failed!',
        `Invalid credentials for bind DN ${pythonDisplay(ref.bindDn)}`,
      );
    case 'timeout':
      return notification(
        'danger',
        'Connection Test Failed!',
        `Connection to LDAP server at ${ref.server}:${ref.port} timed out`,
      );
    case 'ldap-error':
      return notification(
        'danger',
        'Connection Test Failed!',
        `An error occurred: ${outcome.error}`,
      );
  }
}
