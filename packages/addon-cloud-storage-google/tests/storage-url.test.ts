import { describe, expect, test } from 'bun:test';

import {
  GOOGLE_CLOUD_STORAGE_ENDPOINT,
  generateGoogleCloudStorageResource,
  generateGoogleCloudStorageUrl,
  parseGoogleCloudStorageUrl,
} from '../index';

// Expected values produced by the Odoo 20 source:
// cloud_storage_google/models/ir_attachment.py:33-46.

describe('parseGoogleCloudStorageUrl (ir_attachment.py:35-42)', () => {
  test('splits a Google URL into bucket and decoded blob name', () => {
    expect(
      parseGoogleCloudStorageUrl(
        'https://storage.googleapis.com/bucket_name/0/uuid/file%20name.txt',
      ),
    ).toEqual({
      kind: 'ok',
      info: { bucketName: 'bucket_name', blobName: '0/uuid/file name.txt' },
    });
    expect(
      parseGoogleCloudStorageUrl('https://storage.googleapis.com/bucket-name/path/to/blob.txt'),
    ).toEqual({
      kind: 'ok',
      info: { bucketName: 'bucket-name', blobName: 'path/to/blob.txt' },
    });
  });

  test('a blob name may contain a fragment marker and escaped slashes', () => {
    expect(
      parseGoogleCloudStorageUrl('https://storage.googleapis.com/bucket_name/blob.txt#frag'),
    ).toEqual({
      kind: 'ok',
      info: { bucketName: 'bucket_name', blobName: 'blob.txt#frag' },
    });
    expect(
      parseGoogleCloudStorageUrl('https://storage.googleapis.com/bucket_name/0%2Ffile%20name.txt'),
    ).toEqual({
      kind: 'ok',
      info: { bucketName: 'bucket_name', blobName: '0/file name.txt' },
    });
  });

  test('the bucket segment accepts Unicode word characters like Python \\w', () => {
    expect(parseGoogleCloudStorageUrl('https://storage.googleapis.com/bücket/blob.txt')).toEqual({
      kind: 'ok',
      info: { bucketName: 'bücket', blobName: 'blob.txt' },
    });
  });

  for (const url of [
    'https://storage.googleapis.com/bucket_name/blob.txt?x=1',
    'http://storage.googleapis.com/bucket_name/blob.txt',
    'https://storage.googleapis.com/bucket_name/',
    'https://storage.googleapis.com/bucket name/blob.txt',
  ]) {
    test(`rejects ${url} like fullmatch`, () => {
      expect(parseGoogleCloudStorageUrl(url)).toEqual({ kind: 'invalid', url });
    });
  }

  test('an unset url is invalid', () => {
    expect(parseGoogleCloudStorageUrl(null)).toEqual({ kind: 'invalid', url: '' });
    expect(parseGoogleCloudStorageUrl(undefined)).toEqual({ kind: 'invalid', url: '' });
  });
});

describe('generateGoogleCloudStorageUrl (ir_attachment.py:44-46)', () => {
  test('joins the endpoint, bucket and quoted blob name', () => {
    expect(GOOGLE_CLOUD_STORAGE_ENDPOINT).toBe('https://storage.googleapis.com');
    expect(generateGoogleCloudStorageUrl('bucket_name', '0/uuid/file name.txt')).toBe(
      'https://storage.googleapis.com/bucket_name/0/uuid/file%20name.txt',
    );
    expect(generateGoogleCloudStorageUrl('bucket_name', '日本語.txt')).toBe(
      'https://storage.googleapis.com/bucket_name/%E6%97%A5%E6%9C%AC%E8%AA%9E.txt',
    );
  });
});

describe('generateGoogleCloudStorageResource (ir_attachment.py:48-52)', () => {
  test('is the signed URL resource, quoted with safe slash', () => {
    expect(generateGoogleCloudStorageResource('bucket_name', '0/uuid/file name.txt')).toBe(
      '/bucket_name/0/uuid/file%20name.txt',
    );
  });
});
