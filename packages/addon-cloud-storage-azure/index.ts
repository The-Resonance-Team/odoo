// Public entry point: pure ports of Odoo 20 cloud_storage_azure behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// clients, ORM writes, controllers, views, data and the cleanup script's I/O
// are not ported; docs/diff/cloud-storage-azure.md maps every method to
// ported, gap or out of scope.

export {
  formatPythonDatetimeUtc,
  formatUtcDatetime,
  parseUtcDatetime,
  pythonQuote,
  pythonUnquote,
} from './lib/python';

export type { AzureBlobInfo } from './lib/azure-url';
export {
  AZURE_BLOB_HOST,
  AZURE_BLOB_URL_PATTERN,
  formatAzureBlobUrlError,
  generateAzureBlobUrl,
  generateAzureSasUrl,
  parseAzureBlobUrl,
} from './lib/azure-url';

export type { BlobSasErrorCode, GenerateBlobSasInput, UserDelegationKey } from './lib/sas-token';
export {
  BLOB_QUERY_STRING_CONSTANTS,
  BLOB_SAS_ERROR_MESSAGES,
  BlobSasError,
  QUERY_STRING_CONSTANTS,
  X_MS_VERSION,
  createUserDelegationKey,
  generateBlobSas,
  signString,
} from './lib/sas-token';

export type {
  AzureAuthConfiguration,
  AzureAuthResponse,
  DelegationKeyCacheUpdate,
  DelegationKeyFetchOutcome,
  FormRequestDescriptor,
  UserDelegationKeyRequests,
  XmlRequestDescriptor,
} from './lib/azure-auth';
export {
  buildUserDelegationKeyRequests,
  classifyAccessTokenResponse,
  classifyUserDelegationKeyResponse,
  parseUserDelegationKeyXml,
  planDelegationKeyCacheUpdate,
} from './lib/azure-auth';

export type {
  CachedUserDelegationKeyError,
  CachedUserDelegationKeyValue,
  UserDelegationKeyCachePlan,
} from './lib/user-delegation-key';
export {
  USER_DELEGATION_KEY_REFRESH_DAYS,
  USER_DELEGATION_KEY_REUSE_MARGIN_DAYS,
  buildUserDelegationKeyConfig,
  isCachedUserDelegationKeyError,
  planUserDelegationKeyCache,
  planUserDelegationKeyInvalidation,
} from './lib/user-delegation-key';

export type {
  AzureConfigurationPlan,
  AzureConfigurationValues,
  AzureSetupBlobInfo,
  SetupProviderErrorCode,
  SetupProviderResponse,
  UninstallableCheckPlan,
  UninstallPlan,
} from './lib/configuration';
export {
  AZURE_ATTACHMENTS_IN_USE_MESSAGE,
  AZURE_ATTACHMENT_URL_LIKE_PATTERN,
  AZURE_CONFIGURATION_PARAMETERS,
  AZURE_PROVIDER,
  AZURE_UNINSTALL_PARAMETER_KEYS,
  SETUP_PROVIDER_ERROR_MESSAGES,
  buildSetupBlobInfo,
  planAzureConfiguration,
  planSetupProviderResponses,
  planUninstall,
  planUninstallableCheck,
} from './lib/configuration';

export type {
  AzureCloudStorageUrlPlan,
  AzureDelegatePlan,
  AzureDownloadInfo,
  AzureDownloadInfoPlan,
  AzureUploadInfo,
  AzureUploadInfoPlan,
} from './lib/attachment';
export {
  planAzureCloudStorageUrl,
  planAzureDownloadInfo,
  planAzureUploadInfo,
} from './lib/attachment';

export type { ContentDispositionType } from './lib/content-disposition';
export { contentDisposition } from './lib/content-disposition';

export type { DeleteBlobLogLevel, DeleteBlobOutcome } from './lib/cleanup';
export {
  blobUrlFromName,
  chunkEvery,
  collectUnusedBlobUrls,
  hasNextBlobPage,
  planDeleteBlobResponse,
} from './lib/cleanup';
