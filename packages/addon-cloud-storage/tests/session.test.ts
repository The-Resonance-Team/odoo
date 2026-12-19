import { describe, expect, test } from 'bun:test';

import { computeCloudStorageSessionInfo, hasRecordingFeature } from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage/models
//   ir_http.py session_info                   :10-16
//   discuss_channel.py _has_recording_feature :9-12
// Odoo test: addons/cloud_storage/tests/test_rtc.py
//   test_recording_requires_cloud_storage_configuration

describe('computeCloudStorageSessionInfo', () => {
  const input = {
    provider: 'google',
    uploadRecordAttachments: true,
    minFileSize: 5_000_000,
    unsupportedModels: ['mail.thread'],
  };

  test('adds both keys when a provider and the upload flag are set', () => {
    // ir_http.py:13-15
    expect(computeCloudStorageSessionInfo(input)).toEqual({
      cloud_storage_min_file_size: 5_000_000,
      cloud_storage_unsupported_models: ['mail.thread'],
    });
  });

  test('does nothing without a provider', () => {
    expect(computeCloudStorageSessionInfo({ ...input, provider: null })).toBeNull();
    expect(computeCloudStorageSessionInfo({ ...input, provider: '' })).toBeNull();
  });

  test('does nothing without the upload flag', () => {
    // get_bool('cloud_storage_upload_record_attachments')
    expect(computeCloudStorageSessionInfo({ ...input, uploadRecordAttachments: false })).toBeNull();
  });

  test('the minimum size falls back to the 20MB default', () => {
    // :14 ICP.get_int('cloud_storage_min_file_size', DEFAULT)
    expect(computeCloudStorageSessionInfo({ ...input, minFileSize: undefined })).toEqual({
      cloud_storage_min_file_size: 20_000_000,
      cloud_storage_unsupported_models: ['mail.thread'],
    });
    expect(computeCloudStorageSessionInfo({ ...input, minFileSize: null })).toEqual({
      cloud_storage_min_file_size: 20_000_000,
      cloud_storage_unsupported_models: ['mail.thread'],
    });
  });

  test('a configured zero is kept', () => {
    expect(computeCloudStorageSessionInfo({ ...input, minFileSize: 0 })).toEqual({
      cloud_storage_min_file_size: 0,
      cloud_storage_unsupported_models: ['mail.thread'],
    });
  });
});

describe('hasRecordingFeature', () => {
  test('the super value allows recordings', () => {
    // discuss_channel.py:10-12
    expect(hasRecordingFeature(true, {})).toBe(true);
  });

  test('a cloud storage configuration allows recordings', () => {
    // test_recording_requires_cloud_storage_configuration with
    // {'bucket_name': 'recordings'}
    expect(hasRecordingFeature(false, { bucket_name: 'recordings' })).toBe(true);
  });

  test('neither leaves recordings disabled', () => {
    expect(hasRecordingFeature(false, {})).toBe(false);
  });
});
