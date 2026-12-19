import { describe, expect, test } from 'bun:test';

import {
  planGoogleCloudStorageDownloadInfo,
  planGoogleCloudStorageUploadInfo,
  planGoogleCloudStorageUrl,
} from '../index';

// Odoo 20 source: cloud_storage_google/models/ir_attachment.py:57-87.

const GOOGLE_URL = 'https://storage.googleapis.com/bucket_name/0/uuid/file%20name.txt';

describe('planGoogleCloudStorageUrl (ir_attachment.py:57-61)', () => {
  test('another provider delegates to super', () => {
    expect(
      planGoogleCloudStorageUrl({ provider: 'azure', bucketName: 'b', blobName: 'x.txt' }),
    ).toEqual({ kind: 'super' });
  });

  test('Google builds the blob URL', () => {
    expect(
      planGoogleCloudStorageUrl({ provider: 'google', bucketName: 'b', blobName: '0/x y.txt' }),
    ).toEqual({
      kind: 'google',
      url: 'https://storage.googleapis.com/b/0/x%20y.txt',
    });
  });
});

describe('planGoogleCloudStorageDownloadInfo (ir_attachment.py:63-77)', () => {
  const base = {
    provider: 'google',
    url: GOOGLE_URL,
    timeToExpiry: 300,
    mimetype: 'text/plain',
    responseDisposition: 'inline; filename="file name.txt"',
    downloadAttachments: false,
  } as const;

  test('another provider delegates to super', () => {
    expect(planGoogleCloudStorageDownloadInfo({ ...base, provider: 'azure' })).toEqual({
      kind: 'super',
    });
  });

  test('an invalid URL is reported', () => {
    expect(planGoogleCloudStorageDownloadInfo({ ...base, url: 'https://example.com/x' })).toEqual({
      kind: 'invalid-url',
      url: 'https://example.com/x',
    });
  });

  test('Google asks for a GET signed URL with the response type', () => {
    expect(planGoogleCloudStorageDownloadInfo(base)).toEqual({
      kind: 'google',
      timeToExpiry: 300,
      request: {
        resource: '/bucket_name/0/uuid/file%20name.txt',
        method: 'GET',
        expirationSeconds: 300,
        responseType: 'text/plain',
        responseDisposition: null,
        headers: null,
      },
    });
  });

  test('the disposition is only set for attachment downloads', () => {
    expect(planGoogleCloudStorageDownloadInfo({ ...base, downloadAttachments: true })).toEqual({
      kind: 'google',
      timeToExpiry: 300,
      request: {
        resource: '/bucket_name/0/uuid/file%20name.txt',
        method: 'GET',
        expirationSeconds: 300,
        responseType: 'text/plain',
        responseDisposition: 'inline; filename="file name.txt"',
        headers: null,
      },
    });
  });

  test('an empty mimetype becomes null', () => {
    const plan = planGoogleCloudStorageDownloadInfo({ ...base, mimetype: '' });
    expect(plan.kind).toBe('google');
    if (plan.kind === 'google') {
      expect(plan.request.responseType).toBeNull();
    }
  });
});

describe('planGoogleCloudStorageUploadInfo (ir_attachment.py:79-87)', () => {
  test('another provider delegates to super', () => {
    expect(
      planGoogleCloudStorageUploadInfo({
        provider: 'azure',
        url: GOOGLE_URL,
        mimetype: 'text/plain',
      }),
    ).toEqual({ kind: 'super' });
  });

  test('an invalid URL is reported', () => {
    expect(
      planGoogleCloudStorageUploadInfo({ provider: 'google', url: null, mimetype: 'text/plain' }),
    ).toEqual({ kind: 'invalid-url', url: '' });
  });

  test('Google asks for a PUT signed URL with the mimetype header', () => {
    expect(
      planGoogleCloudStorageUploadInfo({
        provider: 'google',
        url: GOOGLE_URL,
        mimetype: 'text/plain',
      }),
    ).toEqual({
      kind: 'google',
      method: 'PUT',
      responseStatus: 200,
      headers: { 'Content-Type': 'text/plain' },
      request: {
        resource: '/bucket_name/0/uuid/file%20name.txt',
        method: 'PUT',
        expirationSeconds: 300,
        responseType: null,
        responseDisposition: null,
        headers: { 'Content-Type': 'text/plain' },
      },
    });
  });

  test('no mimetype means no headers', () => {
    const plan = planGoogleCloudStorageUploadInfo({
      provider: 'google',
      url: GOOGLE_URL,
      mimetype: '',
      uploadExpirationSeconds: 60,
    });
    expect(plan).toEqual({
      kind: 'google',
      method: 'PUT',
      responseStatus: 200,
      headers: null,
      request: {
        resource: '/bucket_name/0/uuid/file%20name.txt',
        method: 'PUT',
        expirationSeconds: 60,
        responseType: null,
        responseDisposition: null,
        headers: null,
      },
    });
  });
});
