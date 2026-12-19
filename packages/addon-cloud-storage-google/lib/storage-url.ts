// Pure ports of the Google Cloud Storage URL helpers.
// Source: odoo-old/addons/cloud_storage_google/models/ir_attachment.py
//   _cloud_storage_google_url_pattern      :33
//   _get_cloud_storage_google_info         :35-42
//   _generate_cloud_storage_google_url     :44-46
//   _generate_cloud_storage_google_signed_url resource :48-52
// The ir.config_parameter read of the bucket name stays in the caller.

import { pythonQuote, pythonUnquote } from './python-url';

/** The endpoint Odoo builds and parses Google URLs with (ir_attachment.py:33,46). */
export const GOOGLE_CLOUD_STORAGE_ENDPOINT = 'https://storage.googleapis.com';

// Python's \w is alphanumeric (Unicode) plus underscore; the property escapes
// keep the bucket segment equally permissive. Bucket names are ASCII in
// practice.
const GOOGLE_CLOUD_STORAGE_URL_PATTERN =
  /^https:\/\/storage\.googleapis\.com\/(?<bucketName>[\p{L}\p{N}_\-.]+)\/(?<blobName>[^?]+)$/u;

export interface GoogleCloudStorageUrlInfo {
  readonly bucketName: string;
  readonly blobName: string;
}

export type GoogleCloudStorageUrlParse =
  | { readonly kind: 'ok'; readonly info: GoogleCloudStorageUrlInfo }
  | { readonly kind: 'invalid'; readonly url: string };

/** The English ValidationError text (ir_attachment.py:38); the caller translates it. */
export const INVALID_GOOGLE_CLOUD_STORAGE_URL_MESSAGE =
  '%s is not a valid Google Cloud Storage URL.';

/**
 * `_get_cloud_storage_google_info` (ir_attachment.py:35-42): only a full
 * match of the URL is accepted (`self.url or ''`, so an empty url is
 * invalid), and the blob name is percent-decoded. Odoo raises a
 * ValidationError; the caller does that for the `invalid` result.
 */
export function parseGoogleCloudStorageUrl(
  url: string | null | undefined,
): GoogleCloudStorageUrlParse {
  const value = url ?? '';
  const match = GOOGLE_CLOUD_STORAGE_URL_PATTERN.exec(value);
  const bucketName = match?.groups?.bucketName;
  const blobName = match?.groups?.blobName;
  if (bucketName === undefined || blobName === undefined) {
    return { kind: 'invalid', url: value };
  }
  return { kind: 'ok', info: { bucketName, blobName: pythonUnquote(blobName) } };
}

/**
 * `_generate_cloud_storage_google_url` (ir_attachment.py:44-46): the
 * endpoint, the bucket name and the blob name quoted with Python's default
 * `safe='/'`.
 */
export function generateGoogleCloudStorageUrl(bucketName: string, blobName: string): string {
  return `${GOOGLE_CLOUD_STORAGE_ENDPOINT}/${bucketName}/${pythonQuote(blobName)}`;
}

/**
 * The `resource` argument of `_generate_cloud_storage_google_signed_url`
 * (ir_attachment.py:49-52): `/{bucket}/{quoted blob}`, already URL-encoded
 * for the signer.
 */
export function generateGoogleCloudStorageResource(bucketName: string, blobName: string): string {
  return `/${bucketName}/${pythonQuote(blobName)}`;
}
