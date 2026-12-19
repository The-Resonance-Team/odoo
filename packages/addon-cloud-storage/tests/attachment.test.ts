import { describe, expect, test } from 'bun:test';

import {
  CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY,
  CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY_CONTEXT_KEY,
  CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY,
  collectUnsupportedAttachmentModels,
  computeDownloadStreamMaxAge,
  generateCloudStorageBlobName,
  getCloudStorageDownloadUrlTimeToExpiry,
  planCloudStorageHttpStream,
  planPostAddCreateAttachment,
  shouldGenerateCloudStorageDownloadInfo,
} from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage/models/ir_attachment.py
// Odoo test: addons/cloud_storage/tests/test_ir_attachment.py
//   test_post_add_create_preserves_mimetype

describe('the URL expiry constants', () => {
  test('both default to 300 seconds', () => {
    // :17-18
    expect(CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY).toBe(300);
    expect(CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY).toBe(300);
  });
});

describe('generateCloudStorageBlobName', () => {
  test('joins the attachment id, the UUID and the file name', () => {
    // :91 f'{self.id}/{uuid.uuid4()}/{self.name}'
    expect(
      generateCloudStorageBlobName({
        id: 42,
        uuid: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        name: 'test_audio.webm',
      }),
    ).toBe('42/7c9e6679-7425-40de-944b-e07fc1f90ae7/test_audio.webm');
  });

  test('keeps the name as-is, slashes included', () => {
    expect(generateCloudStorageBlobName({ id: 1, uuid: 'u', name: 'dir/file.txt' })).toBe(
      '1/u/dir/file.txt',
    );
  });
});

describe('getCloudStorageDownloadUrlTimeToExpiry', () => {
  test('the context override wins', () => {
    // :103-107
    expect(
      getCloudStorageDownloadUrlTimeToExpiry({
        [CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY_CONTEXT_KEY]: 60,
      }),
    ).toBe(60);
  });

  test('the record default applies without an override', () => {
    expect(getCloudStorageDownloadUrlTimeToExpiry({})).toBe(300);
    expect(getCloudStorageDownloadUrlTimeToExpiry({}, 120)).toBe(120);
  });
});

describe('computeDownloadStreamMaxAge', () => {
  test('caches until ten seconds before the expiry', () => {
    // :40-42
    expect(computeDownloadStreamMaxAge(300)).toBe(290);
  });

  test('never goes below zero', () => {
    expect(computeDownloadStreamMaxAge(10)).toBe(0);
    expect(computeDownloadStreamMaxAge(5)).toBe(0);
    expect(computeDownloadStreamMaxAge(0)).toBe(0);
  });
});

describe('planCloudStorageHttpStream', () => {
  test('no download info falls back to the super stream', () => {
    // :26, :44
    expect(planCloudStorageHttpStream({ downloadInfo: null })).toBeNull();
  });

  test('a forced download fetches the bytes', () => {
    // :27-37
    expect(
      planCloudStorageHttpStream({
        downloadInfo: { url: 'https://cloud/x', timeToExpiry: 300 },
        forceDownload: true,
      }),
    ).toEqual({ kind: 'fetch', url: 'https://cloud/x' });
  });

  test('otherwise the client is redirected with the cache window', () => {
    // :39-43
    expect(
      planCloudStorageHttpStream({ downloadInfo: { url: 'https://cloud/x', timeToExpiry: 300 } }),
    ).toEqual({ kind: 'redirect', url: 'https://cloud/x', maxAge: 290 });
  });

  test('a present expiry of zero is kept', () => {
    // 'time_to_expiry' in info is a presence check, not a truthiness check
    expect(
      planCloudStorageHttpStream({ downloadInfo: { url: 'https://cloud/x', timeToExpiry: 0 } }),
    ).toEqual({ kind: 'redirect', url: 'https://cloud/x', maxAge: 0 });
  });

  test('a provider without an expiry redirects without a cache window', () => {
    expect(planCloudStorageHttpStream({ downloadInfo: { url: 'https://cloud/x' } })).toEqual({
      kind: 'redirect',
      url: 'https://cloud/x',
      maxAge: null,
    });
  });
});

describe('shouldGenerateCloudStorageDownloadInfo', () => {
  test('only a cloud attachment with a configuration', () => {
    // :46-50
    expect(
      shouldGenerateCloudStorageDownloadInfo({ type: 'cloud_storage', hasConfiguration: true }),
    ).toBe(true);
    expect(
      shouldGenerateCloudStorageDownloadInfo({ type: 'cloud_storage', hasConfiguration: false }),
    ).toBe(false);
    expect(shouldGenerateCloudStorageDownloadInfo({ type: 'binary', hasConfiguration: true })).toBe(
      false,
    );
  });
});

describe('planPostAddCreateAttachment', () => {
  test('nothing extra without the cloud storage flag', () => {
    // :54
    expect(
      planPostAddCreateAttachment({
        cloudStorage: false,
        providerConfigured: false,
        mimetype: 'audio/webm',
        cloudUrl: 'http://cloud.storage/1',
      }),
    ).toEqual({ kind: 'none' });
  });

  test('a missing provider raises', () => {
    // :55-56
    expect(
      planPostAddCreateAttachment({
        cloudStorage: true,
        providerConfigured: false,
        mimetype: 'audio/webm',
        cloudUrl: 'http://cloud.storage/1',
      }),
    ).toEqual({ kind: 'error', error: 'cloud-storage-not-enabled' });
  });

  test('the write preserves the mimetype and clears the raw data', () => {
    // :57-64, test_post_add_create_preserves_mimetype
    expect(
      planPostAddCreateAttachment({
        cloudStorage: true,
        providerConfigured: true,
        mimetype: 'audio/webm',
        cloudUrl: 'http://cloud.storage/1',
      }),
    ).toEqual({
      kind: 'write',
      values: {
        mimetype: 'audio/webm',
        raw: false,
        type: 'cloud_storage',
        url: 'http://cloud.storage/1',
      },
    });
  });
});

describe('collectUnsupportedAttachmentModels', () => {
  test('the mail main attachment descendants when documents is absent', () => {
    // :144, :148
    expect(
      collectUnsupportedAttachmentModels({
        mailThreadMainAttachmentDescendants: ['mail.thread', 'mail.thread.main.attachment'],
        documentsInstalled: false,
      }),
    ).toEqual(['mail.thread', 'mail.thread.main.attachment']);
  });

  test('documents mixin descendants and documents.document when installed', () => {
    // :145-147
    expect(
      collectUnsupportedAttachmentModels({
        mailThreadMainAttachmentDescendants: ['mail.thread'],
        documentsInstalled: true,
        documentsMixinDescendants: ['documents.mixin', 'documents.document'],
      }),
    ).toEqual(['mail.thread', 'documents.mixin', 'documents.document']);
  });

  test('duplicates collapse like a set', () => {
    expect(
      collectUnsupportedAttachmentModels({
        mailThreadMainAttachmentDescendants: ['a', 'a'],
        documentsInstalled: true,
        documentsMixinDescendants: ['a'],
      }),
    ).toEqual(['a', 'documents.document']);
  });

  test('nothing is unsupported without descendants', () => {
    expect(
      collectUnsupportedAttachmentModels({
        mailThreadMainAttachmentDescendants: [],
        documentsInstalled: false,
      }),
    ).toEqual([]);
  });
});
