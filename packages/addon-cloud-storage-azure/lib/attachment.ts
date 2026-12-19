// Pure ports of the Azure attachment provider hooks.
// Source: odoo-old/addons/cloud_storage_azure/models/ir_attachment.py
//   _generate_cloud_storage_url           :90-94
//   _generate_cloud_storage_download_info :96-112
//   _generate_cloud_storage_upload_info   :114-127
// The shared expiry constants, blob name and download expiry context helper
// come from addon-cloud-storage (cloud_storage/models/ir_attachment.py:17-18,
// 85-91, 103-107). The ir.config_parameter reads, the user delegation key
// fetch and the HTTP requests are the caller's.
import {
  CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY,
  generateCloudStorageBlobName,
  getCloudStorageDownloadUrlTimeToExpiry,
} from '@odoo/addon-cloud-storage';

import {
  generateAzureBlobUrl,
  generateAzureSasUrl,
  parseAzureBlobUrl,
  formatAzureBlobUrlError,
} from './azure-url';
import { contentDisposition } from './content-disposition';
import { AZURE_PROVIDER } from './configuration';
import { generateBlobSas, type UserDelegationKey } from './sas-token';

/** Another provider (or none) means the caller runs the super implementation. */
export interface AzureDelegatePlan {
  readonly kind: 'delegate';
}

/** The URL an Azure attachment is stored under (ir_attachment.py:90-94). */
export type AzureCloudStorageUrlPlan =
  | AzureDelegatePlan
  | {
      readonly kind: 'azure';
      readonly blobName: string;
      readonly url: string;
    };

export function planAzureCloudStorageUrl(input: {
  readonly provider: string | null | undefined;
  readonly accountName: string | null | undefined;
  readonly containerName: string | null | undefined;
  readonly attachmentId: number | string;
  readonly uuid: string;
  readonly name: string;
}): AzureCloudStorageUrlPlan {
  if (input.provider !== AZURE_PROVIDER) {
    return { kind: 'delegate' };
  }
  const blobName = generateCloudStorageBlobName({
    id: input.attachmentId,
    uuid: input.uuid,
    name: input.name,
  });
  return {
    kind: 'azure',
    blobName,
    url: generateAzureBlobUrl({
      accountName: input.accountName ?? '',
      containerName: input.containerName ?? '',
      blobName,
    }),
  };
}

/** The download info the web client receives (ir_attachment.py:96-112). */
export interface AzureDownloadInfo {
  readonly url: string;
  readonly timeToExpiry: number;
}

export type AzureDownloadInfoPlan =
  | AzureDelegatePlan
  | { readonly kind: 'error'; readonly error: 'invalid-url'; readonly message: string }
  | { readonly kind: 'azure'; readonly downloadInfo: AzureDownloadInfo };

/**
 * `_generate_cloud_storage_download_info` (ir_attachment.py:96-112): parse
 * the stored URL, sign a read SAS valid for the download expiry, and return
 * the URL with its lifetime. The cache-control, content type and content
 * disposition overrides are added exactly when Odoo adds them.
 */
export function planAzureDownloadInfo(input: {
  readonly provider: string | null | undefined;
  readonly url: string | null | undefined;
  readonly mimetype: string | null | undefined;
  readonly name: string;
  readonly downloadAttachments: boolean;
  readonly userDelegationKey: UserDelegationKey;
  readonly now: Date;
  /** The record context read by `_get_cloud_storage_download_url_time_to_expiry` (cloud_storage ir_attachment.py:103-107). */
  readonly context?: Readonly<Record<string, unknown>>;
}): AzureDownloadInfoPlan {
  if (input.provider !== AZURE_PROVIDER) {
    return { kind: 'delegate' };
  }
  const info = parseAzureBlobUrl(input.url);
  if (!info) {
    return { kind: 'error', error: 'invalid-url', message: formatAzureBlobUrlError(input.url) };
  }
  const timeToExpiry = getCloudStorageDownloadUrlTimeToExpiry(input.context ?? {});
  const expiry = new Date(input.now.getTime() + timeToExpiry * 1000);
  const token = generateBlobSas({
    ...info,
    userDelegationKey: input.userDelegationKey,
    permission: 'r',
    expiry,
    cacheControl: `private, max-age=${timeToExpiry}`,
    contentType: input.mimetype || null,
    contentDisposition: input.downloadAttachments ? contentDisposition(input.name) : null,
  });
  return {
    kind: 'azure',
    downloadInfo: { url: generateAzureSasUrl(generateAzureBlobUrl(info), token), timeToExpiry },
  };
}

/** The upload info the web client receives (ir_attachment.py:114-127). */
export interface AzureUploadInfo {
  readonly url: string;
  readonly method: 'PUT';
  readonly headers: Readonly<Record<string, string>>;
  readonly responseStatus: 201;
}

export type AzureUploadInfoPlan =
  | AzureDelegatePlan
  | { readonly kind: 'error'; readonly error: 'invalid-url'; readonly message: string }
  | { readonly kind: 'azure'; readonly uploadInfo: AzureUploadInfo };

/**
 * `_generate_cloud_storage_upload_info` (ir_attachment.py:114-127): parse the
 * stored URL, sign a create SAS valid for the upload expiry, and return the
 * PUT request the client performs: a block blob, with the mimetype as
 * Content-Type when set, expecting 201.
 */
export function planAzureUploadInfo(input: {
  readonly provider: string | null | undefined;
  readonly url: string | null | undefined;
  readonly mimetype: string | null | undefined;
  readonly userDelegationKey: UserDelegationKey;
  readonly now: Date;
}): AzureUploadInfoPlan {
  if (input.provider !== AZURE_PROVIDER) {
    return { kind: 'delegate' };
  }
  const info = parseAzureBlobUrl(input.url);
  if (!info) {
    return { kind: 'error', error: 'invalid-url', message: formatAzureBlobUrlError(input.url) };
  }
  const expiry = new Date(input.now.getTime() + CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY * 1000);
  const token = generateBlobSas({
    ...info,
    userDelegationKey: input.userDelegationKey,
    permission: 'c',
    expiry,
  });
  const headers: Record<string, string> = { 'x-ms-blob-type': 'BlockBlob' };
  if (input.mimetype) {
    headers['Content-Type'] = input.mimetype;
  }
  return {
    kind: 'azure',
    uploadInfo: {
      url: generateAzureSasUrl(generateAzureBlobUrl(info), token),
      method: 'PUT',
      headers,
      responseStatus: 201,
    },
  };
}
