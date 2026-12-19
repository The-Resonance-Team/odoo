// Pure ports of the cloud storage attachment metadata behavior.
// Sources: odoo-old/addons/cloud_storage/models/ir_attachment.py
//   _cloud_storage_upload_url_time_to_expiry       :17
//   _cloud_storage_download_url_time_to_expiry     :18
//   _to_http_stream                                :25-44
//   _get_download_info                             :46-50
//   _post_add_create                               :52-64
//   _generate_cloud_storage_blob_name              :85-91
//   _get_cloud_storage_download_url_time_to_expiry :103-107
//   _get_cloud_storage_unsupported_models          :141-148
// The provider hooks _generate_cloud_storage_url (:94-101),
// _generate_cloud_storage_download_info (:109-121) and
// _generate_cloud_storage_upload_info (:123-139) are implemented by the
// provider addons; the HTTP requests, ORM writes, registry lookups and
// ensure_one checks stay in the caller.

/** `_cloud_storage_upload_url_time_to_expiry` (ir_attachment.py:17). */
export const CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY = 300;

/** `_cloud_storage_download_url_time_to_expiry` (ir_attachment.py:18). */
export const CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY = 300;

/** The context key read by `_get_cloud_storage_download_url_time_to_expiry` (ir_attachment.py:103-107). */
export const CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY_CONTEXT_KEY =
  'cloud_storage_download_url_time_to_expiry';

/** The context key checked by `_to_http_stream` (ir_attachment.py:27). */
export const CLOUD_STORAGE_FORCE_DOWNLOAD_CONTEXT_KEY = 'cloud_storage_force_download';

/** The UserError text of `_post_add_create` (ir_attachment.py:55-56); callers translate it. */
export const CLOUD_STORAGE_NOT_ENABLED_MESSAGE = 'Cloud Storage is not enabled';

/**
 * `_generate_cloud_storage_blob_name` (ir_attachment.py:85-91): a unique blob
 * path made of the attachment id, a fresh UUID and the file name. The caller
 * supplies the UUID (`uuid.uuid4()` in Odoo).
 */
export function generateCloudStorageBlobName(input: {
  readonly id: number | string;
  readonly uuid: string;
  readonly name: string;
}): string {
  return `${input.id}/${input.uuid}/${input.name}`;
}

/**
 * `_get_cloud_storage_download_url_time_to_expiry` (ir_attachment.py:103-107):
 * the context override when set, else the record default. Context values are
 * integers in Odoo, so a non-number falls back to the default.
 */
export function getCloudStorageDownloadUrlTimeToExpiry(
  context: Readonly<Record<string, unknown>>,
  defaultSeconds = CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY,
): number {
  const value = context[CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY_CONTEXT_KEY];
  return typeof value === 'number' ? value : defaultSeconds;
}

/**
 * `_to_http_stream` (ir_attachment.py:40-42): cache the redirection until ten
 * seconds before the URL expires, never below zero.
 */
export function computeDownloadStreamMaxAge(timeToExpiry: number): number {
  return Math.max(timeToExpiry - 10, 0);
}

/** The download info a provider generates (`_generate_cloud_storage_download_info`). */
export interface CloudStorageDownloadInfo {
  readonly url: string;
  readonly timeToExpiry?: number;
}

/**
 * `_to_http_stream` (ir_attachment.py:25-44): no download info falls back to
 * the super stream (`null`); a forced download fetches the bytes; otherwise
 * the client is redirected to the URL, cached until ten seconds before its
 * expiry when the provider reports one.
 */
export type CloudStorageHttpStreamPlan =
  | { readonly kind: 'fetch'; readonly url: string }
  | { readonly kind: 'redirect'; readonly url: string; readonly maxAge: number | null };

export function planCloudStorageHttpStream(input: {
  readonly downloadInfo: CloudStorageDownloadInfo | null | undefined;
  readonly forceDownload?: boolean;
}): CloudStorageHttpStreamPlan | null {
  const info = input.downloadInfo;
  if (!info) {
    return null;
  }
  if (input.forceDownload) {
    return { kind: 'fetch', url: info.url };
  }
  return {
    kind: 'redirect',
    url: info.url,
    maxAge: info.timeToExpiry === undefined ? null : computeDownloadStreamMaxAge(info.timeToExpiry),
  };
}

/**
 * `_get_download_info` (ir_attachment.py:46-50): only a cloud storage
 * attachment with a usable configuration generates download info.
 */
export function shouldGenerateCloudStorageDownloadInfo(input: {
  readonly type: string;
  readonly hasConfiguration: boolean;
}): boolean {
  return input.type === 'cloud_storage' && input.hasConfiguration;
}

/** The values `_post_add_create` writes on a cloud attachment (ir_attachment.py:57-64). */
export interface CloudStorageAttachmentValues {
  readonly mimetype: string;
  readonly raw: false;
  readonly type: 'cloud_storage';
  readonly url: string;
}

/**
 * `_post_add_create` (ir_attachment.py:52-64): nothing extra unless the
 * upload asked for cloud storage; then a provider must be configured, and
 * each record is written with its mimetype preserved (not guessed), no raw
 * data, the cloud storage type and the generated blob URL.
 */
export type PostAddCreateAttachmentPlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'error'; readonly error: 'cloud-storage-not-enabled' }
  | { readonly kind: 'write'; readonly values: CloudStorageAttachmentValues };

export function planPostAddCreateAttachment(input: {
  readonly cloudStorage: boolean;
  readonly providerConfigured: boolean;
  readonly mimetype: string;
  readonly cloudUrl: string;
}): PostAddCreateAttachmentPlan {
  if (!input.cloudStorage) {
    return { kind: 'none' };
  }
  if (!input.providerConfigured) {
    return { kind: 'error', error: 'cloud-storage-not-enabled' };
  }
  return {
    kind: 'write',
    values: {
      mimetype: input.mimetype,
      raw: false,
      type: 'cloud_storage',
      url: input.cloudUrl,
    },
  };
}

/**
 * `_get_cloud_storage_unsupported_models` (ir_attachment.py:141-148): the
 * models whose attachments stay local because their business code reads the
 * data. The mail thread main attachment descendants are always included;
 * when the documents module is installed, its mixin descendants and
 * `documents.document` are added. The registry descendant lookups are the
 * caller's. Odoo returns `list(set)`, so the order is not significant here
 * either.
 */
export function collectUnsupportedAttachmentModels(input: {
  readonly mailThreadMainAttachmentDescendants: Iterable<string>;
  readonly documentsInstalled: boolean;
  readonly documentsMixinDescendants?: Iterable<string>;
}): string[] {
  const models = new Set(input.mailThreadMainAttachmentDescendants);
  if (input.documentsInstalled) {
    for (const model of input.documentsMixinDescendants ?? []) {
      models.add(model);
    }
    models.add('documents.document');
  }
  return [...models];
}
