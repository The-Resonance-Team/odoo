// Pure ports of the res.config.settings field values.
// Source: odoo-old/addons/cloud_storage_google/models/res_config_settings.py
//   get_values                              :42-47
//   _compute_cloud_storage_google_account_info :49-53
// The binary field widget, the transient record and the ir.config_parameter
// write stay in the caller.

export const GOOGLE_SERVICE_ACCOUNT_KEY_FIELD = 'cloud_storage_google_service_account_key';
export const GOOGLE_ACCOUNT_INFO_FIELD = 'cloud_storage_google_account_info';

export interface GoogleSettingsValues {
  readonly cloud_storage_google_service_account_key?: Uint8Array;
}

/**
 * `_compute_cloud_storage_google_account_info` (res_config_settings.py:49-53):
 * the uploaded JSON key file decoded as UTF-8, or `false` when no file is set.
 * Invalid UTF-8 throws like Python's `bytes.decode`.
 */
export function computeGoogleAccountInfo(
  serviceAccountKey: Uint8Array | null | undefined,
): string | false {
  if (!serviceAccountKey || serviceAccountKey.length === 0) {
    return false;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(serviceAccountKey);
}

/**
 * `get_values` (res_config_settings.py:42-47): a stored account info is
 * shown as the raw UTF-8 bytes of the JSON key file.
 */
export function getGoogleSettingsValues(
  accountInfo: string | null | undefined,
): GoogleSettingsValues {
  if (!accountInfo) {
    return {};
  }
  return {
    [GOOGLE_SERVICE_ACCOUNT_KEY_FIELD]: new TextEncoder().encode(accountInfo),
  };
}
