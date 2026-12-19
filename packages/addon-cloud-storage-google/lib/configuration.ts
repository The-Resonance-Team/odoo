// Pure ports of the Google cloud storage configuration decisions.
// Sources: odoo-old/addons/cloud_storage_google
//   models/res_config_settings.py
//     _setup_cloud_storage_provider        :55-96
//     _get_cloud_storage_configuration     :98-106
//     _check_cloud_storage_uninstallable   :108-122
//   __init__.py uninstall_hook             :6-13
//   data/neutralize.sql                   :1-5
// The ir.config_parameter reads and writes, the SQL query, the HTTP requests
// and the exceptions stay in the caller.

/** The provider value this addon handles (res_config_settings.py:25). */
export const GOOGLE_CLOUD_STORAGE_PROVIDER = 'google';

/** `ir.config_parameter` keys (res_config_settings.py:27-40). */
export const CLOUD_STORAGE_PROVIDER_PARAMETER = 'cloud_storage_provider';
export const GOOGLE_CLOUD_STORAGE_BUCKET_NAME_PARAMETER = 'cloud_storage_google_bucket_name';
export const GOOGLE_CLOUD_STORAGE_ACCOUNT_INFO_PARAMETER = 'cloud_storage_google_account_info';

/** The URL prefix the uninstall check selects (res_config_settings.py:117). */
export const GOOGLE_CLOUD_STORAGE_ATTACHMENT_URL_PREFIX = 'https://storage.googleapis.com/';

export type GoogleCloudStorageConfiguration = Readonly<Record<string, string>>;

/**
 * `_get_cloud_storage_configuration` (res_config_settings.py:98-106): with
 * another provider selected Odoo calls super, represented by `undefined`;
 * with Google selected the bucket name and account info are returned only
 * when both are set, otherwise `{}`.
 */
export function selectGoogleCloudStorageConfiguration(input: {
  readonly provider: string | null | undefined;
  readonly bucketName: string | null | undefined;
  readonly accountInfo: string | null | undefined;
}): GoogleCloudStorageConfiguration | undefined {
  if (input.provider !== GOOGLE_CLOUD_STORAGE_PROVIDER) {
    return undefined;
  }
  const configuration: GoogleCloudStorageConfiguration = {
    bucket_name: input.bucketName ?? '',
    account_info: input.accountInfo ?? '',
  };
  return Object.values(configuration).every(Boolean) ? configuration : {};
}

/** The CORS rule patched on the bucket (res_config_settings.py:80-85). */
export interface GoogleBucketCorsRule {
  readonly origin: readonly string[];
  readonly method: readonly string[];
  readonly responseHeader: readonly string[];
  readonly maxAgeSeconds: number;
}

/** `cors` (res_config_settings.py:80-85): allow previews and direct uploads. */
export function buildGoogleBucketCorsRule(maxAgeSeconds: number): GoogleBucketCorsRule {
  return {
    origin: ['*'],
    method: ['GET', 'PUT'],
    responseHeader: ['Content-Type', 'Content-Disposition'],
    maxAgeSeconds,
  };
}

/** `json.dumps({'cors': cors})` (res_config_settings.py:93) as a value. */
export function buildGoogleBucketCorsPayload(maxAgeSeconds: number): {
  readonly cors: readonly GoogleBucketCorsRule[];
} {
  return { cors: [buildGoogleBucketCorsRule(maxAgeSeconds)] };
}

/**
 * `blob_name` (res_config_settings.py:63): `f'0/{datetime.now(UTC)}.txt'`
 * with Python's UTC datetime rendering `YYYY-MM-DD HH:MM:SS.ffffff+00:00`.
 * The fresh name avoids overwriting a blob left by an earlier check.
 */
export function googleSetupBlobName(now: Date): string {
  const iso = now.toISOString();
  const [date, time] = iso.split('T');
  const microseconds = time.slice(9, 12).padEnd(6, '0');
  return `0/${date} ${time.slice(0, 8)}.${microseconds}+00:00.txt`;
}

/** The provider setup decision before the bucket requests (res_config_settings.py:55-63). */
export type GoogleBucketSetupPlan =
  | { readonly kind: 'delegate' }
  | {
      readonly kind: 'google';
      readonly blobName: string;
      readonly corsRule: GoogleBucketCorsRule;
    };

export function planGoogleBucketSetup(input: {
  readonly provider: string | null | undefined;
  readonly now: Date;
  readonly maxAgeSeconds: number;
}): GoogleBucketSetupPlan {
  if (input.provider !== GOOGLE_CLOUD_STORAGE_PROVIDER) {
    return { kind: 'delegate' };
  }
  return {
    kind: 'google',
    blobName: googleSetupBlobName(input.now),
    corsRule: buildGoogleBucketCorsRule(input.maxAgeSeconds),
  };
}

/** The bucket requests whose non-200 status raises (res_config_settings.py:68-96). */
export type GoogleBucketSetupError = 'upload' | 'download' | 'cors';

/**
 * The English ValidationError texts (res_config_settings.py:70,76,96); the
 * caller appends the response text and translates them. Odoo's download
 * branch (:76) appends the upload response text - a source bug preserved in
 * the ledger, not in these messages.
 */
export const GOOGLE_BUCKET_SETUP_ERROR_MESSAGES: Readonly<Record<GoogleBucketSetupError, string>> =
  {
    upload: 'The account info is not allowed to upload blobs to the bucket.',
    download: 'The account info is not allowed to download blobs from the bucket.',
    cors: "The account info is not allowed to set the bucket's CORS.",
  };

/**
 * Each `if response.status_code != 200` of `_setup_cloud_storage_provider`
 * (res_config_settings.py:69,75,95): the step's error, or `null` when it
 * passed. The caller runs the steps in Odoo's order and stops on the first
 * error.
 */
export function classifyGoogleBucketSetupResponse(
  step: GoogleBucketSetupError,
  status: number,
): GoogleBucketSetupError | null {
  return status === 200 ? null : step;
}

/** The English UserError text (res_config_settings.py:122); the caller translates it. */
export const GOOGLE_ATTACHMENTS_IN_USE_MESSAGE =
  'Some Google attachments are in use, please migrate cloud storages before disable the provider';

/**
 * The SQL predicate of `_check_cloud_storage_uninstallable`
 * (res_config_settings.py:112-120): a cloud storage attachment whose URL is
 * on the Google endpoint. The query is the caller's.
 */
export function isGoogleCloudAttachment(input: {
  readonly type: string;
  readonly url: string | null | undefined;
}): boolean {
  return (
    input.type === 'cloud_storage' &&
    (input.url ?? '').startsWith(GOOGLE_CLOUD_STORAGE_ATTACHMENT_URL_PREFIX)
  );
}

export type CloudStorageUninstallableCheck =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'ok' }
  | { readonly kind: 'error'; readonly error: 'google-attachments-in-use' };

/**
 * `_check_cloud_storage_uninstallable` (res_config_settings.py:108-122):
 * another provider delegates to super; Google raises a UserError when a Google
 * attachment is still in use.
 */
export function planCloudStorageUninstallableCheck(input: {
  readonly provider: string | null | undefined;
  readonly hasGoogleAttachments: boolean;
}): CloudStorageUninstallableCheck {
  if (input.provider !== GOOGLE_CLOUD_STORAGE_PROVIDER) {
    return { kind: 'delegate' };
  }
  return input.hasGoogleAttachments
    ? { kind: 'error', error: 'google-attachments-in-use' }
    : { kind: 'ok' };
}

/**
 * `uninstall_hook` (__init__.py:6-13) as an ordered plan. When Google is the
 * provider the uninstallable check runs first and, on error, the hook raises
 * so the provider is not cleared and the parameters are not removed. Then the
 * provider is cleared and both Google parameters are deleted.
 */
export interface GoogleUninstallHookPlan {
  readonly checkUninstallable: boolean;
  readonly error: 'google-attachments-in-use' | null;
  readonly clearProvider: boolean;
  readonly removeParameters: readonly string[];
}

export function planGoogleUninstallHook(input: {
  readonly provider: string | null | undefined;
  readonly hasGoogleAttachments: boolean;
}): GoogleUninstallHookPlan {
  const check = planCloudStorageUninstallableCheck(input);
  if (check.kind === 'error') {
    return {
      checkUninstallable: true,
      error: check.error,
      clearProvider: false,
      removeParameters: [],
    };
  }
  const isGoogle = input.provider === GOOGLE_CLOUD_STORAGE_PROVIDER;
  return {
    checkUninstallable: isGoogle,
    error: null,
    clearProvider: isGoogle,
    removeParameters: [
      GOOGLE_CLOUD_STORAGE_BUCKET_NAME_PARAMETER,
      GOOGLE_CLOUD_STORAGE_ACCOUNT_INFO_PARAMETER,
    ],
  };
}
