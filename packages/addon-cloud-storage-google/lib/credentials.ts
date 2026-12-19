// Pure port of the Google service-account credential cache decision.
// Source: odoo-old/addons/cloud_storage_google/models/ir_attachment.py
//   CloudStorageGoogleCredentials           :15
//   get_cloud_storage_google_credential     :18-28
// The google-auth credential construction, the per-database cache and the
// ir.config_parameter read stay in the caller.

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { readonly [key: string]: JsonValue };

/**
 * `json.loads` (ir_attachment.py:23): the account info is a JSON document.
 * Invalid JSON throws a SyntaxError, like Python's JSONDecodeError.
 */
export function parseGoogleAccountInfo(accountInfo: string): JsonValue {
  return JSON.parse(accountInfo) as JsonValue;
}

/** Python `==` for JSON values: objects compare unordered, arrays ordered. */
export function jsonValuesEqual(
  left: JsonValue | undefined,
  right: JsonValue | undefined,
): boolean {
  if (left === right) return true;
  if (left === null || right === null || left === undefined || right === undefined) {
    return false;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    return left.every((value, index) => jsonValuesEqual(value, right[index]));
  }
  if (typeof left === 'object' && typeof right === 'object') {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every((key) => key in right && jsonValuesEqual(left[key], right[key]))
    );
  }
  return false;
}

/**
 * The credential cache outcome: reuse the cached credential or build one for
 * the parsed account info.
 */
export type GoogleCredentialPlan =
  | { readonly kind: 'reuse' }
  | { readonly kind: 'create'; readonly accountInfo: JsonValue };

/**
 * `get_cloud_storage_google_credential` (ir_attachment.py:18-28): the
 * cached credential is reused when the parsed account info equals the cached
 * account info, otherwise a new credential is created and cached. The cache
 * is keyed by database name in Odoo; that key is the caller's.
 */
export function planGoogleCredential(input: {
  readonly cachedAccountInfo: JsonValue | undefined;
  readonly accountInfo: JsonValue;
}): GoogleCredentialPlan {
  return jsonValuesEqual(input.cachedAccountInfo, input.accountInfo)
    ? { kind: 'reuse' }
    : { kind: 'create', accountInfo: input.accountInfo };
}
