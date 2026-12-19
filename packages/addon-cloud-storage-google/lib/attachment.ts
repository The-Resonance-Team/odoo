// Pure ports of the Google attachment URL and signed URL request values.
// Source: odoo-old/addons/cloud_storage_google/models/ir_attachment.py
//   _generate_cloud_storage_url           :57-61
//   _generate_cloud_storage_download_info :63-77
//   _generate_cloud_storage_upload_info   :79-87
// The provider dispatch replaces Odoo's super() calls: 'super' means the
// caller runs the base addon-cloud-storage hook. The HTTP signing, the ORM
// reads and the content_disposition helper stay in the caller.

import { CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY } from '@odoo/addon-cloud-storage';

import {
  generateGoogleCloudStorageResource,
  generateGoogleCloudStorageUrl,
  parseGoogleCloudStorageUrl,
} from './storage-url';

/** The request values handed to the V4 signer (see signed-url). */
export interface GoogleSignedUrlRequest {
  /** Already URL-encoded `/{bucket}/{blob}`. */
  readonly resource: string;
  readonly method: 'GET' | 'PUT';
  readonly expirationSeconds: number;
  readonly responseType: string | null;
  readonly responseDisposition: string | null;
  readonly headers: Readonly<Record<string, string>> | null;
}

/** `_generate_cloud_storage_url` (ir_attachment.py:57-61). */
export type GoogleCloudStorageUrlPlan =
  | { readonly kind: 'super' }
  | { readonly kind: 'google'; readonly url: string };

export function planGoogleCloudStorageUrl(input: {
  readonly provider: string | null | undefined;
  readonly bucketName: string;
  readonly blobName: string;
}): GoogleCloudStorageUrlPlan {
  if (input.provider !== 'google') {
    return { kind: 'super' };
  }
  return {
    kind: 'google',
    url: generateGoogleCloudStorageUrl(input.bucketName, input.blobName),
  };
}

/** `_generate_cloud_storage_download_info` (ir_attachment.py:63-77). */
export type GoogleDownloadInfoPlan =
  | { readonly kind: 'super' }
  | { readonly kind: 'invalid-url'; readonly url: string }
  | {
      readonly kind: 'google';
      readonly request: GoogleSignedUrlRequest;
      readonly timeToExpiry: number;
    };

export function planGoogleCloudStorageDownloadInfo(input: {
  readonly provider: string | null | undefined;
  readonly url: string | null | undefined;
  readonly timeToExpiry: number;
  readonly mimetype: string | null | undefined;
  /** `content_disposition(name)`, computed by the caller. */
  readonly responseDisposition: string | null | undefined;
  readonly downloadAttachments: boolean;
}): GoogleDownloadInfoPlan {
  if (input.provider !== 'google') {
    return { kind: 'super' };
  }
  const parsed = parseGoogleCloudStorageUrl(input.url);
  if (parsed.kind === 'invalid') {
    return { kind: 'invalid-url', url: parsed.url };
  }
  return {
    kind: 'google',
    timeToExpiry: input.timeToExpiry,
    request: {
      resource: generateGoogleCloudStorageResource(parsed.info.bucketName, parsed.info.blobName),
      method: 'GET',
      expirationSeconds: input.timeToExpiry,
      responseType: input.mimetype || null,
      responseDisposition: input.downloadAttachments ? (input.responseDisposition ?? null) : null,
      headers: null,
    },
  };
}

/** `_generate_cloud_storage_upload_info` (ir_attachment.py:79-87). */
export type GoogleUploadInfoPlan =
  | { readonly kind: 'super' }
  | { readonly kind: 'invalid-url'; readonly url: string }
  | {
      readonly kind: 'google';
      readonly request: GoogleSignedUrlRequest;
      readonly method: 'PUT';
      readonly responseStatus: 200;
      readonly headers: Readonly<Record<string, string>> | null;
    };

export function planGoogleCloudStorageUploadInfo(input: {
  readonly provider: string | null | undefined;
  readonly url: string | null | undefined;
  readonly mimetype: string | null | undefined;
  readonly uploadExpirationSeconds?: number;
}): GoogleUploadInfoPlan {
  if (input.provider !== 'google') {
    return { kind: 'super' };
  }
  const parsed = parseGoogleCloudStorageUrl(input.url);
  if (parsed.kind === 'invalid') {
    return { kind: 'invalid-url', url: parsed.url };
  }
  const headers = input.mimetype ? { 'Content-Type': input.mimetype } : null;
  return {
    kind: 'google',
    method: 'PUT',
    responseStatus: 200,
    headers,
    request: {
      resource: generateGoogleCloudStorageResource(parsed.info.bucketName, parsed.info.blobName),
      method: 'PUT',
      expirationSeconds: input.uploadExpirationSeconds ?? CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY,
      responseType: null,
      responseDisposition: null,
      headers,
    },
  };
}
