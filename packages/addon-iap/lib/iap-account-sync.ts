// Pure ports of iap.account server synchronization, warning alerts and token
// rotation responses.
// Source: odoo-old/addons/iap/models/iap_account.py (pinned 67611077d3ee).

import { ROTATE_TOKEN_UNEXPECTED_MESSAGE } from './iap-account';
import { tokensMatch } from './iap-common';

/** `write` warning-alert sync decision (iap_account.py:136-141). */
export function shouldUpdateWarningAlerts(
  vals: Readonly<Record<string, unknown>>,
  disableIapUpdate: boolean,
): boolean {
  if (disableIapUpdate) return false;
  return 'warning_threshold' in vals || 'warning_user_ids' in vals;
}

export interface IapWarningRecipient {
  readonly email: string | null | undefined;
  readonly lang: string | null | undefined;
}

export interface IapWarningEmail {
  readonly email: string | false;
  readonly lang_code: string;
}

export interface IapWarningAlertPayload {
  readonly account_token: string;
  readonly warning_threshold: number;
  readonly warning_emails: readonly IapWarningEmail[];
}

/** `write` warning-alert payload (iap_account.py:145-153). */
export function computeWarningAlertPayload(
  accountToken: string,
  warningThreshold: number,
  warningUsers: readonly IapWarningRecipient[],
  defaultLang: string,
): IapWarningAlertPayload {
  return {
    account_token: accountToken,
    warning_threshold: warningThreshold,
    warning_emails: warningUsers.map((user) => ({
      email: user.email || false,
      lang_code: user.lang || defaultLang,
    })),
  };
}

export interface IapRotateTokenResponse {
  readonly error?: unknown;
  readonly new_account_token?: string | null;
}

/**
 * `action_rotate_token` response checks (iap_account.py:105-113, 129-132):
 * a server error and an empty new token share the same user message.
 */
export function checkRotateTokenResponse(data: IapRotateTokenResponse): string | null {
  if (data.error) return ROTATE_TOKEN_UNEXPECTED_MESSAGE;
  if (!data.new_account_token) return ROTATE_TOKEN_UNEXPECTED_MESSAGE;
  return null;
}

export interface IapAccountServiceRef {
  readonly token: string;
  readonly serviceName: string | null;
}

export interface IapAccountInformationParams {
  readonly iap_accounts: ReadonlyArray<{ readonly token: string; readonly service: string }>;
  readonly dbuuid: string;
}

/** `_get_account_information_from_iap` params (iap_account.py:167-173). */
export function computeAccountInformationParams(
  accounts: readonly IapAccountServiceRef[],
  dbuuid: string,
): IapAccountInformationParams {
  return {
    iap_accounts: accounts.flatMap((account) =>
      account.serviceName === null ? [] : [{ token: account.token, service: account.serviceName }],
    ),
    dbuuid,
  };
}

/**
 * `_get_account_information_from_iap` token matching (iap_account.py:185-188):
 * `secrets.compare_digest` against each account token, in account order.
 */
export function matchAccountsByToken<T extends { readonly token: string }>(
  accounts: readonly T[],
  token: string,
): T[] {
  return accounts.filter((account) => tokensMatch(account.token, token));
}
