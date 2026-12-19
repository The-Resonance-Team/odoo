import { describe, expect, test } from 'bun:test';

import {
  blobUrlFromName,
  chunkEvery,
  collectUnusedBlobUrls,
  hasNextBlobPage,
  planDeleteBlobResponse,
} from '../index';

// Odoo 20 source: addons/cloud_storage_azure/utils/cleanup_cloud_storage_azure.py
// :61-133. The script has no tests; the expected values are read from it.

describe('chunkEvery', () => {
  test('splits into consecutive pieces', () => {
    // :87-92
    expect(chunkEvery(2, [1, 2, 3, 4, 5])).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunkEvery(3, [1, 2, 3])).toEqual([[1, 2, 3]]);
  });

  test('nothing for an empty iterable or a non-positive size', () => {
    // islice(iterator, 0) is empty, so the while loop ends
    expect(chunkEvery(2, [])).toEqual([]);
    expect(chunkEvery(0, [1, 2])).toEqual([]);
  });
});

describe('collectUnusedBlobUrls', () => {
  test('keeps the blob URLs no attachment references', () => {
    // :95-108
    expect(
      collectUnusedBlobUrls(['https://a/1', 'https://a/2', 'https://a/3'], ['https://a/2']),
    ).toEqual(['https://a/1', 'https://a/3']);
  });

  test('keeps duplicates in listing order', () => {
    expect(collectUnusedBlobUrls(['x', 'x'], [])).toEqual(['x', 'x']);
  });
});

describe('blobUrlFromName', () => {
  test('builds the quoted blob URL', () => {
    // :78 f"https://{account}.blob.core.windows.net/{container}/{quote(name)}"
    expect(
      blobUrlFromName({
        accountName: 'accountname',
        containerName: 'container-name',
        blobName: 'dir/file name.txt',
      }),
    ).toBe('https://accountname.blob.core.windows.net/container-name/dir/file%20name.txt');
  });
});

describe('hasNextBlobPage', () => {
  test('only a None marker stops the listing', () => {
    // :80-82
    expect(hasNextBlobPage(null)).toBe(false);
    expect(hasNextBlobPage('')).toBe(true);
    expect(hasNextBlobPage('marker')).toBe(true);
  });
});

describe('planDeleteBlobResponse', () => {
  test('202 is a deletion', () => {
    // :122-124
    expect(planDeleteBlobResponse(202)).toEqual({ outcome: 'deleted', logLevel: 'info' });
  });

  test('404 is already deleted', () => {
    // :125-126
    expect(planDeleteBlobResponse(404)).toEqual({
      outcome: 'already-deleted',
      logLevel: 'debug',
    });
  });

  test('anything else is a warning', () => {
    // :127-128
    expect(planDeleteBlobResponse(500)).toEqual({ outcome: 'failed', logLevel: 'warning' });
  });
});
