import { describe, expect, test } from 'bun:test';

import {
  GOOGLE_ATTACHMENTS_IN_USE_MESSAGE,
  GOOGLE_BUCKET_SETUP_ERROR_MESSAGES,
  GOOGLE_CLOUD_STORAGE_ACCOUNT_INFO_PARAMETER,
  GOOGLE_CLOUD_STORAGE_BUCKET_NAME_PARAMETER,
  buildGoogleBucketCorsPayload,
  buildGoogleBucketCorsRule,
  classifyGoogleBucketSetupResponse,
  googleSetupBlobName,
  isGoogleCloudAttachment,
  planCloudStorageUninstallableCheck,
  planGoogleBucketSetup,
  planGoogleUninstallHook,
  selectGoogleCloudStorageConfiguration,
} from '../index';

// Odoo 20 source: cloud_storage_google/models/res_config_settings.py and
// __init__.py.

describe('selectGoogleCloudStorageConfiguration (res_config_settings.py:98-106)', () => {
  test('Google returns its values only when all are set', () => {
    expect(
      selectGoogleCloudStorageConfiguration({
        provider: 'google',
        bucketName: 'bucket_name',
        accountInfo: '{"type": "service_account"}',
      }),
    ).toEqual({ bucket_name: 'bucket_name', account_info: '{"type": "service_account"}' });
    expect(
      selectGoogleCloudStorageConfiguration({
        provider: 'google',
        bucketName: 'b',
        accountInfo: '',
      }),
    ).toEqual({});
    expect(
      selectGoogleCloudStorageConfiguration({
        provider: 'google',
        bucketName: null,
        accountInfo: null,
      }),
    ).toEqual({});
  });

  test('another provider delegates to super', () => {
    expect(
      selectGoogleCloudStorageConfiguration({
        provider: 'azure',
        bucketName: 'b',
        accountInfo: 'a',
      }),
    ).toBeUndefined();
    expect(
      selectGoogleCloudStorageConfiguration({ provider: null, bucketName: 'b', accountInfo: 'a' }),
    ).toBeUndefined();
  });
});

describe('bucket CORS (res_config_settings.py:78-93)', () => {
  test('the rule allows previews and direct uploads', () => {
    expect(buildGoogleBucketCorsRule(300)).toEqual({
      origin: ['*'],
      method: ['GET', 'PUT'],
      responseHeader: ['Content-Type', 'Content-Disposition'],
      maxAgeSeconds: 300,
    });
    expect(buildGoogleBucketCorsPayload(300)).toEqual({
      cors: [
        {
          origin: ['*'],
          method: ['GET', 'PUT'],
          responseHeader: ['Content-Type', 'Content-Disposition'],
          maxAgeSeconds: 300,
        },
      ],
    });
  });
});

describe('googleSetupBlobName (res_config_settings.py:63)', () => {
  test('renders the Python UTC datetime', () => {
    expect(googleSetupBlobName(new Date('2026-12-19T12:34:56.789Z'))).toBe(
      '0/2026-12-19 12:34:56.789000+00:00.txt',
    );
    expect(googleSetupBlobName(new Date('2026-01-02T03:04:05.000Z'))).toBe(
      '0/2026-01-02 03:04:05.000000+00:00.txt',
    );
  });
});

describe('planGoogleBucketSetup (res_config_settings.py:55-63)', () => {
  test('another provider delegates to super', () => {
    expect(
      planGoogleBucketSetup({ provider: 'azure', now: new Date(0), maxAgeSeconds: 300 }),
    ).toEqual({ kind: 'delegate' });
  });

  test('Google prepares the blob name and CORS rule', () => {
    expect(
      planGoogleBucketSetup({
        provider: 'google',
        now: new Date('2026-12-19T12:34:56.789Z'),
        maxAgeSeconds: 300,
      }),
    ).toEqual({
      kind: 'google',
      blobName: '0/2026-12-19 12:34:56.789000+00:00.txt',
      corsRule: {
        origin: ['*'],
        method: ['GET', 'PUT'],
        responseHeader: ['Content-Type', 'Content-Disposition'],
        maxAgeSeconds: 300,
      },
    });
  });
});

describe('classifyGoogleBucketSetupResponse (res_config_settings.py:69,75,95)', () => {
  test('a non-200 status is the step error, 200 passes', () => {
    expect(classifyGoogleBucketSetupResponse('upload', 200)).toBeNull();
    expect(classifyGoogleBucketSetupResponse('upload', 403)).toBe('upload');
    expect(classifyGoogleBucketSetupResponse('download', 404)).toBe('download');
    expect(classifyGoogleBucketSetupResponse('cors', 400)).toBe('cors');
  });

  test('the source messages', () => {
    expect(GOOGLE_BUCKET_SETUP_ERROR_MESSAGES.upload).toBe(
      'The account info is not allowed to upload blobs to the bucket.',
    );
    expect(GOOGLE_BUCKET_SETUP_ERROR_MESSAGES.download).toBe(
      'The account info is not allowed to download blobs from the bucket.',
    );
    expect(GOOGLE_BUCKET_SETUP_ERROR_MESSAGES.cors).toBe(
      "The account info is not allowed to set the bucket's CORS.",
    );
  });
});

describe('isGoogleCloudAttachment (res_config_settings.py:112-120)', () => {
  test('a cloud storage attachment on the Google endpoint', () => {
    expect(
      isGoogleCloudAttachment({
        type: 'cloud_storage',
        url: 'https://storage.googleapis.com/bucket/blob.txt',
      }),
    ).toBe(true);
  });

  test('other types or URLs do not match', () => {
    expect(
      isGoogleCloudAttachment({ type: 'binary', url: 'https://storage.googleapis.com/b' }),
    ).toBe(false);
    expect(isGoogleCloudAttachment({ type: 'cloud_storage', url: 'https://azure.example/b' })).toBe(
      false,
    );
    expect(isGoogleCloudAttachment({ type: 'cloud_storage', url: null })).toBe(false);
  });
});

describe('planCloudStorageUninstallableCheck (res_config_settings.py:108-122)', () => {
  test('dispatches by provider and reports Google attachments', () => {
    expect(
      planCloudStorageUninstallableCheck({ provider: 'azure', hasGoogleAttachments: true }),
    ).toEqual({ kind: 'delegate' });
    expect(
      planCloudStorageUninstallableCheck({ provider: 'google', hasGoogleAttachments: false }),
    ).toEqual({ kind: 'ok' });
    expect(
      planCloudStorageUninstallableCheck({ provider: 'google', hasGoogleAttachments: true }),
    ).toEqual({ kind: 'error', error: 'google-attachments-in-use' });
    expect(GOOGLE_ATTACHMENTS_IN_USE_MESSAGE).toBe(
      'Some Google attachments are in use, please migrate cloud storages before disable the provider',
    );
  });
});

describe('planGoogleUninstallHook (__init__.py:6-13)', () => {
  test('Google with attachments raises before clearing anything', () => {
    expect(planGoogleUninstallHook({ provider: 'google', hasGoogleAttachments: true })).toEqual({
      checkUninstallable: true,
      error: 'google-attachments-in-use',
      clearProvider: false,
      removeParameters: [],
    });
  });

  test('Google without attachments clears the provider and removes the parameters', () => {
    expect(planGoogleUninstallHook({ provider: 'google', hasGoogleAttachments: false })).toEqual({
      checkUninstallable: true,
      error: null,
      clearProvider: true,
      removeParameters: [
        GOOGLE_CLOUD_STORAGE_BUCKET_NAME_PARAMETER,
        GOOGLE_CLOUD_STORAGE_ACCOUNT_INFO_PARAMETER,
      ],
    });
  });

  test('another provider only removes the Google parameters', () => {
    expect(planGoogleUninstallHook({ provider: 'azure', hasGoogleAttachments: true })).toEqual({
      checkUninstallable: false,
      error: null,
      clearProvider: false,
      removeParameters: ['cloud_storage_google_bucket_name', 'cloud_storage_google_account_info'],
    });
  });
});
