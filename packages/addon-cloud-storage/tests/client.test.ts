import { describe, expect, test } from 'bun:test';

import {
  CLOUD_UPLOAD_RESPONSE_MESSAGES,
  TEXT_THUMBNAIL_SIZE,
  classifyCloudUploadResponse,
  getCloudTextFetchHeaders,
  isCloudText,
  isCloudTextInViewer,
  shouldUploadToCloudStorage,
} from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage/static/src
//   core/common/attachment_model_patch.js
//   core/public_web/attachment_upload_service_patch.js
// Odoo test: addons/cloud_storage/static/tests/attachment_list.test.js
// The web client runs in JavaScript; these are its pure decisions ported to
// TypeScript.

describe('TEXT_THUMBNAIL_SIZE', () => {
  test('is 4096 bytes', () => {
    // attachment_model_patch.js:5
    expect(TEXT_THUMBNAIL_SIZE).toBe(4096);
  });
});

describe('isCloudText', () => {
  test('a cloud text attachment is cloud text', () => {
    // attachment_model_patch.js:15-18
    expect(isCloudText({ isText: true, mimetype: 'text/plain', type: 'cloud_storage' })).toBe(true);
  });

  test('HTML, non-text and non-cloud attachments are not', () => {
    expect(isCloudText({ isText: true, mimetype: 'text/html', type: 'cloud_storage' })).toBe(false);
    expect(isCloudText({ isText: false, mimetype: 'text/plain', type: 'cloud_storage' })).toBe(
      false,
    );
    expect(isCloudText({ isText: true, mimetype: 'text/plain', type: 'binary' })).toBe(false);
  });
});

describe('isCloudTextInViewer', () => {
  test('cloud text except JSON is shown in the viewer', () => {
    // attachment_model_patch.js:19-22
    expect(isCloudTextInViewer({ isCloudText: true, mimetype: 'text/plain' })).toBe(true);
    expect(isCloudTextInViewer({ isCloudText: true, mimetype: 'application/json' })).toBe(false);
    expect(isCloudTextInViewer({ isCloudText: false, mimetype: 'text/plain' })).toBe(false);
  });
});

describe('getCloudTextFetchHeaders', () => {
  test('a thumbnail asks for the first 4096 bytes', () => {
    // attachment_model_patch.js:85
    expect(getCloudTextFetchHeaders(true)).toEqual({ Range: 'bytes=0-4095' });
  });

  test('the full file asks for everything', () => {
    expect(getCloudTextFetchHeaders(false)).toEqual({});
  });
});

describe('shouldUploadToCloudStorage', () => {
  const input = {
    hasAiAgent: false,
    minFileSize: 20_000_000,
    fileSize: 20_000_001,
    unsupportedModels: ['mail.thread'],
    threadModel: 'res.partner',
  };

  test('a large file on a supported thread goes to the cloud', () => {
    // attachment_upload_service_patch.js:86-101
    expect(shouldUploadToCloudStorage(input)).toBe(true);
  });

  test('the comparison is strict', () => {
    expect(shouldUploadToCloudStorage({ ...input, fileSize: 20_000_000 })).toBe(false);
  });

  test('a missing session minimum disables the upload', () => {
    expect(shouldUploadToCloudStorage({ ...input, minFileSize: undefined })).toBe(false);
    expect(shouldUploadToCloudStorage({ ...input, minFileSize: null })).toBe(false);
  });

  test('a zero minimum still allows any non-empty file', () => {
    expect(shouldUploadToCloudStorage({ ...input, minFileSize: 0, fileSize: 1 })).toBe(true);
  });

  test('AI agents and unsupported models stay local', () => {
    expect(shouldUploadToCloudStorage({ ...input, hasAiAgent: true })).toBe(false);
    expect(shouldUploadToCloudStorage({ ...input, threadModel: 'mail.thread' })).toBe(false);
  });
});

describe('classifyCloudUploadResponse', () => {
  test('the expected status keeps the attachment', () => {
    // attachment_upload_service_patch.js:53-60 (Google 200, Azure 201)
    expect(classifyCloudUploadResponse({ status: 200, expectedStatus: 200 })).toBe('ok');
    expect(classifyCloudUploadResponse({ status: 201, expectedStatus: 201 })).toBe('ok');
  });

  test('403 is checked before the expected status', () => {
    // :41-51
    expect(classifyCloudUploadResponse({ status: 403, expectedStatus: 201 })).toBe('forbidden');
    expect(classifyCloudUploadResponse({ status: 403, expectedStatus: 403 })).toBe('forbidden');
  });

  test('any other status is a cloud storage error', () => {
    expect(classifyCloudUploadResponse({ status: 200, expectedStatus: 201 })).toBe(
      'unexpected-status',
    );
    expect(classifyCloudUploadResponse({ status: 500, expectedStatus: 201 })).toBe(
      'unexpected-status',
    );
  });

  test('the failure messages are the Odoo texts', () => {
    // :44, :54
    expect(CLOUD_UPLOAD_RESPONSE_MESSAGES.forbidden).toBe(
      'You are not allowed to upload file to the cloud storage',
    );
    expect(CLOUD_UPLOAD_RESPONSE_MESSAGES['unexpected-status']).toBe('Cloud storage error');
  });
});
