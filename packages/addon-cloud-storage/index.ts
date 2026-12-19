// Public entry point: pure ports of Odoo 20 cloud_storage behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// provider addons (cloud_storage_azure, cloud_storage_google), the HTTP
// clients, the ORM writes, the controllers and the web assets are not ported;
// docs/diff/cloud-storage.md maps every method to ported, gap or out of scope.

export type {
  CloudStorageConfiguration,
  SetCloudStorageValuesError,
  SetCloudStorageValuesInput,
  SetCloudStorageValuesPlan,
} from './lib/configuration';
export {
  DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
  SET_CLOUD_STORAGE_VALUES_ERROR_MESSAGES,
  hasCloudStorageConfiguration,
  minFileSizeBytes,
  minFileSizeMegabytes,
  planSetCloudStorageValues,
  selectProviderConfiguration,
} from './lib/configuration';

export type {
  CloudStorageAttachmentValues,
  CloudStorageDownloadInfo,
  CloudStorageHttpStreamPlan,
  PostAddCreateAttachmentPlan,
} from './lib/attachment';
export {
  CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY,
  CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY_CONTEXT_KEY,
  CLOUD_STORAGE_FORCE_DOWNLOAD_CONTEXT_KEY,
  CLOUD_STORAGE_NOT_ENABLED_MESSAGE,
  CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY,
  collectUnsupportedAttachmentModels,
  computeDownloadStreamMaxAge,
  generateCloudStorageBlobName,
  getCloudStorageDownloadUrlTimeToExpiry,
  planCloudStorageHttpStream,
  planPostAddCreateAttachment,
  shouldGenerateCloudStorageDownloadInfo,
} from './lib/attachment';

export type { MigrateRemoteToLocalPlan, MigratedAttachmentValues } from './lib/migration';
export { formatCloudStorageMigrationError, planMigrateRemoteToLocal } from './lib/migration';

export type { CloudStorageSessionInfo } from './lib/session';
export { computeCloudStorageSessionInfo, hasRecordingFeature } from './lib/session';

export type { CloudUploadResponseBranch } from './lib/client';
export {
  CLOUD_UPLOAD_RESPONSE_MESSAGES,
  TEXT_THUMBNAIL_SIZE,
  classifyCloudUploadResponse,
  getCloudTextFetchHeaders,
  isCloudText,
  isCloudTextInViewer,
  shouldUploadToCloudStorage,
} from './lib/client';
