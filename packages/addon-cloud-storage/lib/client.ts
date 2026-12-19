// Pure ports of the cloud storage web client decisions.
// Sources: odoo-old/addons/cloud_storage/static/src
//   core/common/attachment_model_patch.js
//     TEXT_THUMBNAIL_SIZE          :5
//     isCloudText                  :15-18
//     isCloudTextInViewer          :19-22
//     _fetchCloudText range header :82-93
//   core/public_web/attachment_upload_service_patch.js
//     upload response branching    :37-60
//     _upload cloud decision       :86-101
// The fetch, the blob URL lifecycle, the XMLHttpRequest and the notification
// service stay in the caller.

/** `TEXT_THUMBNAIL_SIZE` (attachment_model_patch.js:5). */
export const TEXT_THUMBNAIL_SIZE = 4096;

/**
 * `isCloudText` (attachment_model_patch.js:15-18): a text attachment stored in
 * the cloud, except HTML which the server already serves from the cloud URL.
 */
export function isCloudText(input: {
  readonly isText: boolean;
  readonly mimetype: string;
  readonly type: string;
}): boolean {
  return input.isText && input.mimetype !== 'text/html' && input.type === 'cloud_storage';
}

/**
 * `isCloudTextInViewer` (attachment_model_patch.js:19-22): cloud text shown in
 * the viewer, except JSON which the server already serves from the cloud URL.
 */
export function isCloudTextInViewer(input: {
  readonly isCloudText: boolean;
  readonly mimetype: string;
}): boolean {
  return input.isCloudText && input.mimetype !== 'application/json';
}

/**
 * `_fetchCloudText` headers (attachment_model_patch.js:82-93): a thumbnail
 * only asks for the first `TEXT_THUMBNAIL_SIZE` bytes.
 */
export function getCloudTextFetchHeaders(head: boolean): Readonly<Record<string, string>> {
  return head ? { Range: `bytes=0-${TEXT_THUMBNAIL_SIZE - 1}` } : {};
}

/**
 * `_upload` (attachment_upload_service_patch.js:86-101): a file goes through
 * the cloud when the thread is not an AI agent, the session exposes a minimum
 * size, the file is strictly larger than it and the thread model is
 * supported.
 */
export function shouldUploadToCloudStorage(input: {
  readonly hasAiAgent: boolean;
  readonly minFileSize: number | null | undefined;
  readonly fileSize: number;
  readonly unsupportedModels: readonly string[];
  readonly threadModel: string;
}): boolean {
  return (
    !input.hasAiAgent &&
    input.minFileSize !== null &&
    input.minFileSize !== undefined &&
    input.fileSize > input.minFileSize &&
    !input.unsupportedModels.includes(input.threadModel)
  );
}

/** The three branches of the upload response handler (attachment_upload_service_patch.js:37-60). */
export type CloudUploadResponseBranch = 'forbidden' | 'unexpected-status' | 'ok';

/** The English source text of the two failure branches; callers translate it. */
export const CLOUD_UPLOAD_RESPONSE_MESSAGES: Readonly<
  Record<Exclude<CloudUploadResponseBranch, 'ok'>, string>
> = {
  forbidden: 'You are not allowed to upload file to the cloud storage',
  'unexpected-status': 'Cloud storage error',
};

/**
 * The upload response branching: 403 means the server token expired or the
 * upload is not allowed, any status other than the provider's expected one
 * (Google 200, Azure 201) is a cloud storage error, otherwise the attachment
 * is kept.
 */
export function classifyCloudUploadResponse(input: {
  readonly status: number;
  readonly expectedStatus: number;
}): CloudUploadResponseBranch {
  if (input.status === 403) {
    return 'forbidden';
  }
  return input.status === input.expectedStatus ? 'ok' : 'unexpected-status';
}
