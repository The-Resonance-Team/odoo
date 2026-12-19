// Pure ports of the manual Azure blob cleanup script.
// Source: odoo-old/addons/cloud_storage_azure/utils/cleanup_cloud_storage_azure.py
//   list_blob_urls           :61-84 (pagination decision :80-82)
//   split_every              :87-92
//   get_blobs_to_be_deleted  :95-108
//   delete_blobs             :111-133 (response handling :122-128)
// The XML-RPC search, the blob listing and deletion requests and the logging
// are the caller's.
import { generateAzureBlobUrl } from './azure-url';

/** `split_every` (cleanup:87-92): consecutive pieces of at most `size` items. */
export function chunkEvery<T>(size: number, items: Iterable<T>): T[][] {
  if (size <= 0) {
    return [];
  }
  const chunks: T[][] = [];
  let chunk: T[] = [];
  for (const item of items) {
    chunk.push(item);
    if (chunk.length === size) {
      chunks.push(chunk);
      chunk = [];
    }
  }
  if (chunk.length > 0) {
    chunks.push(chunk);
  }
  return chunks;
}

/**
 * `get_blobs_to_be_deleted` (cleanup:95-108): the blob URLs that no
 * `ir.attachment` URL references, in listing order. The batch search is the
 * caller's; the batching does not change the result.
 */
export function collectUnusedBlobUrls(
  blobUrls: Iterable<string>,
  usedUrls: Iterable<string>,
): string[] {
  const used = new Set(usedUrls);
  return [...blobUrls].filter((blobUrl) => !used.has(blobUrl));
}

/** `list_blob_urls` (cleanup:61-84): the URL of one listed blob. */
export function blobUrlFromName(input: {
  readonly accountName: string;
  readonly containerName: string;
  readonly blobName: string;
}): string {
  return generateAzureBlobUrl(input);
}

/**
 * `list_blob_urls` pagination (cleanup:80-82): the loop stops only when the
 * `NextMarker` text is `None`; an empty marker keeps going.
 */
export function hasNextBlobPage(nextMarker: string | null): boolean {
  return nextMarker !== null;
}

/** The three `delete_blobs` response cases (cleanup:122-128). */
export type DeleteBlobOutcome = 'deleted' | 'already-deleted' | 'failed';

/** The log level of each `delete_blobs` response case (cleanup:122-128). */
export type DeleteBlobLogLevel = 'info' | 'debug' | 'warning';

/** `delete_blobs` response handling (cleanup:122-128): 202 deleted, 404 already gone, else a warning. */
export function planDeleteBlobResponse(statusCode: number): {
  readonly outcome: DeleteBlobOutcome;
  readonly logLevel: DeleteBlobLogLevel;
} {
  if (statusCode === 202) {
    return { outcome: 'deleted', logLevel: 'info' };
  }
  if (statusCode === 404) {
    return { outcome: 'already-deleted', logLevel: 'debug' };
  }
  return { outcome: 'failed', logLevel: 'warning' };
}
