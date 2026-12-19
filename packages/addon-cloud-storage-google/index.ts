// Public entry point: pure ports of Odoo 20 cloud_storage_google behavior
// (Google Cloud Storage URL parsing and generation, V4 signed URL
// construction, the service-account credential cache decision, the settings
// values, the provider configuration and the uninstall decisions).
// Implementation lives in lib/ and is private (packages/README.md). The
// google-auth and HTTP clients, the ORM writes, the controllers, the views and
// the data files are not ported; docs/diff/cloud-storage-google.md maps every
// method to ported, gap or out of scope.

export { pythonQuote, pythonUnquote } from './lib/python-url';

export type { GoogleCloudStorageUrlInfo, GoogleCloudStorageUrlParse } from './lib/storage-url';
export {
  GOOGLE_CLOUD_STORAGE_ENDPOINT,
  INVALID_GOOGLE_CLOUD_STORAGE_URL_MESSAGE,
  generateGoogleCloudStorageResource,
  generateGoogleCloudStorageUrl,
  parseGoogleCloudStorageUrl,
} from './lib/storage-url';

export type {
  CanonicalHeaders,
  HeaderInput,
  SignedUrlExpiration,
  SignedUrlSigner,
  SignedUrlV4Input,
  V4Timestamps,
} from './lib/signed-url';
export {
  SEVEN_DAYS_IN_SECONDS,
  generateSignedUrlV4,
  getCanonicalHeaders,
  getExpirationSecondsV4,
  getV4NowDtstamps,
} from './lib/signed-url';

export type { GoogleCredentialPlan, JsonValue } from './lib/credentials';
export { jsonValuesEqual, parseGoogleAccountInfo, planGoogleCredential } from './lib/credentials';

export type {
  CloudStorageUninstallableCheck,
  GoogleBucketCorsRule,
  GoogleBucketSetupError,
  GoogleBucketSetupPlan,
  GoogleCloudStorageConfiguration,
  GoogleUninstallHookPlan,
} from './lib/configuration';
export {
  CLOUD_STORAGE_PROVIDER_PARAMETER,
  GOOGLE_ATTACHMENTS_IN_USE_MESSAGE,
  GOOGLE_BUCKET_SETUP_ERROR_MESSAGES,
  GOOGLE_CLOUD_STORAGE_ACCOUNT_INFO_PARAMETER,
  GOOGLE_CLOUD_STORAGE_ATTACHMENT_URL_PREFIX,
  GOOGLE_CLOUD_STORAGE_BUCKET_NAME_PARAMETER,
  GOOGLE_CLOUD_STORAGE_PROVIDER,
  buildGoogleBucketCorsPayload,
  buildGoogleBucketCorsRule,
  classifyGoogleBucketSetupResponse,
  googleSetupBlobName,
  isGoogleCloudAttachment,
  planCloudStorageUninstallableCheck,
  planGoogleBucketSetup,
  planGoogleUninstallHook,
  selectGoogleCloudStorageConfiguration,
} from './lib/configuration';

export type { GoogleSettingsValues } from './lib/settings';
export {
  GOOGLE_ACCOUNT_INFO_FIELD,
  GOOGLE_SERVICE_ACCOUNT_KEY_FIELD,
  computeGoogleAccountInfo,
  getGoogleSettingsValues,
} from './lib/settings';

export type {
  GoogleCloudStorageUrlPlan,
  GoogleDownloadInfoPlan,
  GoogleSignedUrlRequest,
  GoogleUploadInfoPlan,
} from './lib/attachment';
export {
  planGoogleCloudStorageDownloadInfo,
  planGoogleCloudStorageUploadInfo,
  planGoogleCloudStorageUrl,
} from './lib/attachment';
