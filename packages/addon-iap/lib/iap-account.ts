// Pure ports of iap.account behavior.
// Source: odoo-old/addons/iap/models/iap_account.py (pinned 67611077d3ee).
// ORM wiring, HTTP, cursors, commits and DML are not ported;
// docs/diff/iap.md maps every method.

import { createHash } from 'node:crypto';

import type { OdooDomain } from './iap-common';
import { formatPythonFloat, formatPythonInteger, pythonRound } from './iap-common';

/** Default IAP endpoint (iap_account.py:22). */
export const DEFAULT_IAP_ENDPOINT = 'https://iap.odoo.com';

/** The URL returned in test mode by `get_credits_url` (iap_account.py:290-291). */
export const TEST_CREDITS_URL = 'test_url';

/** `get` message when the service does not exist (iap_account.py:253-254). */
export const NO_SERVICE_MESSAGE = 'No service exists with the provided technical name';

/** `validate_warning_alerts` negative-threshold message (iap_account.py:70-71). */
export const WARNING_THRESHOLD_NEGATIVE_MESSAGE = 'Please set a positive email alert threshold.';

/** `action_rotate_token` lock message (iap_account.py:93-94). */
export const ROTATE_TOKEN_BUSY_MESSAGE =
  'Unable to rotate token, another process is busy. Please try later.';

/** `action_rotate_token` server-response message (iap_account.py:104-113, 128-132). */
export const ROTATE_TOKEN_UNEXPECTED_MESSAGE =
  'Unexpected while contacting IAP. Please contact the support.';

/** `_hash_iap_token` empty-key message (iap_account.py:312-313). */
export const IAP_TOKEN_INVALID_MESSAGE = 'The IAP token provided is invalid or empty.';

export interface IapBalanceInput {
  readonly balanceAmount: number;
  readonly integerBalance: boolean;
  readonly unitName: string | null | undefined;
}

/**
 * `_compute_balance` (iap_account.py:56-60): round to an integer when the
 * service has an integer balance, otherwise to 4 decimals, then append the
 * unit name with Odoo's always-present separating space.
 */
export function computeBalance({
  balanceAmount,
  integerBalance,
  unitName,
}: IapBalanceInput): string {
  const rounded = pythonRound(balanceAmount, integerBalance ? 0 : 4);
  const amount = integerBalance ? formatPythonInteger(rounded) : formatPythonFloat(rounded);
  return `${amount} ${unitName || ''}`;
}

/** `_compute_is_balance_below_warning_threshold` (iap_account.py:62-65). */
export function computeIsBalanceBelowWarningThreshold(
  balanceAmount: number,
  warningThreshold: number,
): boolean {
  return balanceAmount <= warningThreshold;
}

export interface IapWarningUser {
  readonly name: string;
  readonly email: string | null | undefined;
}

/** The second `validate_warning_alerts` message (iap_account.py:74-77). */
export function warningRecipientsWithoutEmailMessage(names: readonly string[]): string {
  return `One of the email alert recipients doesn't have an email address set. Users: ${names.join(',')}`;
}

/**
 * `validate_warning_alerts` (iap_account.py:67-77): the negative threshold is
 * checked first, then recipients without an email. Returns Odoo's message or
 * null; the UserError raise is the caller's.
 */
export function validateWarningAlerts(
  warningThreshold: number,
  warningUsers: readonly IapWarningUser[],
): string | null {
  if (warningThreshold < 0) return WARNING_THRESHOLD_NEGATIVE_MESSAGE;
  const usersWithoutEmail = warningUsers.filter((user) => !user.email).map((user) => user.name);
  if (usersWithoutEmail.length > 0) return warningRecipientsWithoutEmailMessage(usersWithoutEmail);
  return null;
}

export interface IapServerAccountInformation {
  readonly balance: number;
  readonly warning_threshold: number;
  readonly registered: string;
}

export interface IapAccountInfoValues {
  readonly balanceAmount: number;
  readonly warningThreshold: number;
  readonly state: string;
  readonly serviceLocked: boolean;
}

/** `_get_account_info` (iap_account.py:209-215). */
export function computeAccountInfo(information: IapServerAccountInformation): IapAccountInfoValues {
  return {
    balanceAmount: information.balance,
    warningThreshold: information.warning_threshold,
    state: information.registered,
    serviceLocked: true,
  };
}

/** `create` name default (iap_account.py:223-224). */
export function computeCreatedAccountName(
  name: string | null | undefined,
  serviceName: string,
): string {
  return name || serviceName;
}

/** `create` token suffix on a neutralized database (iap_account.py:225-227). */
export function computeNeutralizedAccountToken(token: string): string {
  return `${token.split('+')[0]}+disabled`;
}

/**
 * `_hash_iap_token` (iap_account.py:308-314): the suffix after `+` is
 * disregarded, then the key is SHA-1 hashed. Returns null for an empty key
 * instead of raising the UserError.
 */
export function hashIapToken(key: string | null | undefined): string | null {
  const normalized = (key ?? '').split('+')[0];
  if (!normalized) return null;
  return createHash('sha1').update(normalized, 'utf8').digest('hex');
}

/** `get` search domain (iap_account.py:230-237). */
export function computeAccountDomain(
  serviceName: string,
  companyIds: readonly number[],
): OdooDomain {
  return [
    ['service_name', '=', serviceName],
    '|',
    ['company_ids', 'in', companyIds],
    ['company_ids', '=', false],
  ];
}

/**
 * `get` account preference (iap_account.py:278-281): the first account with a
 * company wins, otherwise the first account of the id-desc result.
 */
export function selectIapAccount<T extends { readonly companyIds: readonly number[] }>(
  accounts: readonly T[],
): T | null {
  return accounts.find((account) => account.companyIds.length > 0) ?? accounts[0] ?? null;
}

/** `get_credits_url` test short circuit (iap_account.py:287-291). */
export function isCreditsUrlTestMode(testEnable: boolean, currentTest: boolean): boolean {
  return testEnable || currentTest;
}

export interface IapConfigAccountUrlInput {
  readonly hasGroup: boolean;
  readonly accountId: number | null;
  readonly menuId: number;
}

/**
 * `get_config_account_url` (iap_account.py:351-362): null without the
 * no-one group, otherwise the account form URL with or without an account.
 */
export function computeConfigAccountUrl({
  hasGroup,
  accountId,
  menuId,
}: IapConfigAccountUrlInput): string | null {
  if (!hasGroup) return null;
  if (accountId !== null) {
    return `/odoo/action-iap.iap_account_action/${accountId}?menu_id=${menuId}`;
  }
  return `/odoo/action-iap.iap_account_action?menu_id=${menuId}`;
}

export interface IapCreditInput {
  readonly hasAccount: boolean;
  readonly rpcValue?: number;
  readonly failed?: boolean;
}

/**
 * `get_credits` (iap_account.py:364-384): 0 without an account, -1 when the
 * balance call raised a request error, otherwise the server value.
 */
export function resolveCredit({ hasAccount, rpcValue, failed }: IapCreditInput): number {
  if (!hasAccount) return 0;
  if (failed) return -1;
  return rpcValue ?? 0;
}
