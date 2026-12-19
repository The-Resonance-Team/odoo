// Pure ports of the user delegation key cache decisions.
// Source: odoo-old/addons/cloud_storage_azure/models/ir_attachment.py
//   CloudStorageAzureUserDelegationKeys :13
//   get_cloud_storage_azure_user_delegation_key :16-59
//   key_start_time / key_expiry_time :43-44
//   expiry check :36-42
//   cache writes :54-58
// and odoo-old/addons/cloud_storage_azure/models/res_config_settings.py
//   invalidation sequence :100-105
// The module-level cache, the ir.config_parameter reads and the raise are the
// caller's.
import { parseUtcDatetime } from './python';
import type { UserDelegationKey } from './sas-token';

/** `timedelta(days=7)` (ir_attachment.py:44): the key lifetime asked from Azure. */
export const USER_DELEGATION_KEY_REFRESH_DAYS = 7;

/** `timedelta(days=1)` (ir_attachment.py:41): a key closer than a day to expiry is refreshed. */
export const USER_DELEGATION_KEY_REUSE_MARGIN_DAYS = 1;

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

/** The ValidationError cached in place of a key after a ClientAuthenticationError (ir_attachment.py:55-57). */
export interface CachedUserDelegationKeyError {
  readonly kind: 'error';
  readonly message: string;
}

/** What the per-database cache holds (ir_attachment.py:13). */
export type CachedUserDelegationKeyValue = UserDelegationKey | CachedUserDelegationKeyError;

export function isCachedUserDelegationKeyError(
  value: CachedUserDelegationKeyValue,
): value is CachedUserDelegationKeyError {
  return 'kind' in value && value.kind === 'error';
}

/**
 * The configuration dict `get_cloud_storage_azure_user_delegation_key`
 * compares (ir_attachment.py:32-35): the provider configuration without
 * `container_name`, plus the invalidation sequence.
 */
export function buildUserDelegationKeyConfig(
  configuration: Readonly<Record<string, string | null | undefined>>,
  sequence: number,
): Record<string, string | number> {
  const config: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(configuration)) {
    if (key === 'container_name') {
      continue;
    }
    config[key] = value ?? '';
  }
  config.sequence = sequence;
  return config;
}

/** Dict equality: same keys and values, order-insensitive (ir_attachment.py:36). */
function sameConfiguration(
  left: Readonly<Record<string, string | number>> | null | undefined,
  right: Readonly<Record<string, string | number>> | null | undefined,
): boolean {
  if (left === right) {
    return true;
  }
  if (!left || !right) {
    return false;
  }
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => key in right && left[key] === right[key])
  );
}

/** What `get_cloud_storage_azure_user_delegation_key` decides (ir_attachment.py:31-59). */
export type UserDelegationKeyCachePlan =
  | { readonly kind: 'reuse'; readonly key: UserDelegationKey }
  | { readonly kind: 'raise'; readonly error: CachedUserDelegationKeyError }
  | {
      readonly kind: 'fetch';
      readonly config: Record<string, string | number>;
      readonly keyStartTime: Date;
      readonly keyExpiryTime: Date;
    };

/**
 * `get_cloud_storage_azure_user_delegation_key` (ir_attachment.py:31-59): a
 * cached error is raised first, then a cached key is reused while it expires
 * more than a day from now, and otherwise a new key is fetched for the next
 * seven days. The cache is not invalidated by the ORM cache, only by a
 * configuration change or the sequence (ir_attachment.py:20-27).
 */
export function planUserDelegationKeyCache(input: {
  readonly configuration: Readonly<Record<string, string | null | undefined>>;
  readonly sequence: number;
  readonly cachedConfig?: Readonly<Record<string, string | number>> | null;
  readonly cachedValue?: CachedUserDelegationKeyValue | null;
  readonly now: Date;
}): UserDelegationKeyCachePlan {
  const config = buildUserDelegationKeyConfig(input.configuration, input.sequence);
  if (sameConfiguration(config, input.cachedConfig)) {
    const cached = input.cachedValue;
    if (cached && isCachedUserDelegationKeyError(cached)) {
      return { kind: 'raise', error: cached };
    }
    if (cached) {
      const expiry = cached.signedExpiry ? parseUtcDatetime(cached.signedExpiry) : null;
      const reuseLimit = new Date(
        input.now.getTime() + USER_DELEGATION_KEY_REUSE_MARGIN_DAYS * DAY_IN_MILLISECONDS,
      );
      if (expiry && expiry.getTime() > reuseLimit.getTime()) {
        return { kind: 'reuse', key: cached };
      }
    }
  }
  return {
    kind: 'fetch',
    config,
    keyStartTime: input.now,
    keyExpiryTime: new Date(
      input.now.getTime() + USER_DELEGATION_KEY_REFRESH_DAYS * DAY_IN_MILLISECONDS,
    ),
  };
}

/**
 * `set_values` invalidation (res_config_settings.py:100-105): when the form
 * asks to invalidate, the sequence is incremented and written back, which
 * makes the cached configuration differ on the next read. Returns the new
 * sequence, or `null` when nothing is written.
 */
export function planUserDelegationKeyInvalidation(input: {
  readonly invalidate: boolean;
  readonly oldSequence: number;
}): number | null {
  return input.invalidate ? input.oldSequence + 1 : null;
}
