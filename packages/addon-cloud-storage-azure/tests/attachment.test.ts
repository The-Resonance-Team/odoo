import { describe, expect, test } from 'bun:test';

import { planAzureCloudStorageUrl, planAzureDownloadInfo, planAzureUploadInfo } from '../index';
import { DUMMY_USER_DELEGATION_KEY } from './fixtures';

// Odoo 20 source: addons/cloud_storage_azure/models/ir_attachment.py:90-127.
// Odoo test: test_cloud_storage_azure.py test_generate_sas_url and
// test_cloud_storage_azure_attachment_controller.py
// test_cloud_storage_azure_attachment_upload (upload headers and status).
// The expected SAS tokens were produced by running the Odoo helpers.

const now = new Date('2026-01-01T00:00:00Z');
const blobUrl = 'https://accountname.blob.core.windows.net/container-name/1/uuid/test%20file.txt';

describe('planAzureCloudStorageUrl', () => {
  test('another provider delegates to super', () => {
    // :91-92
    expect(
      planAzureCloudStorageUrl({
        provider: 'google',
        accountName: 'accountname',
        containerName: 'container-name',
        attachmentId: 1,
        uuid: 'uuid',
        name: 'test.txt',
      }),
    ).toEqual({ kind: 'delegate' });
  });

  test('an Azure URL from the blob name', () => {
    // :93-94
    expect(
      planAzureCloudStorageUrl({
        provider: 'azure',
        accountName: 'accountname',
        containerName: 'container-name',
        attachmentId: 42,
        uuid: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        name: 'test file.txt',
      }),
    ).toEqual({
      kind: 'azure',
      blobName: '42/7c9e6679-7425-40de-944b-e07fc1f90ae7/test file.txt',
      url: 'https://accountname.blob.core.windows.net/container-name/42/7c9e6679-7425-40de-944b-e07fc1f90ae7/test%20file.txt',
    });
  });
});

describe('planAzureDownloadInfo', () => {
  const input = {
    provider: 'azure',
    url: blobUrl,
    mimetype: 'text/plain',
    name: 'test file.txt',
    downloadAttachments: false,
    userDelegationKey: DUMMY_USER_DELEGATION_KEY,
    now,
  };

  test('another provider delegates to super', () => {
    // :97-98
    expect(planAzureDownloadInfo({ ...input, provider: 'google' })).toEqual({ kind: 'delegate' });
  });

  test('signs a read URL with cache control and content type', () => {
    // :99-112
    expect(planAzureDownloadInfo(input)).toEqual({
      kind: 'azure',
      downloadInfo: {
        url: `${blobUrl}?se=2026-01-01T00%3A05%3A00Z&sp=r&sv=2023-11-03&sr=b&rscc=private%2C%20max-age%3D300&rsct=text/plain&skoid=signed_oid&sktid=signed_tid&skt=2026-01-01T00%3A00%3A00Z&ske=2026-01-08T00%3A00%3A00Z&sks=b&skv=2023-11-03&sig=55r92Ku9Te7GOYbTOcKHHix9YiIGcBkHI/LTEOmOxXk%3D`,
        timeToExpiry: 300,
      },
    });
  });

  test('adds the content disposition only for the download context', () => {
    // :109 self.env.context.get('download_attachments')
    const withDisposition = planAzureDownloadInfo({ ...input, downloadAttachments: true });
    expect(withDisposition.kind).toBe('azure');
    if (withDisposition.kind === 'azure') {
      expect(withDisposition.downloadInfo.url).toBe(
        `${blobUrl}?se=2026-01-01T00%3A05%3A00Z&sp=r&sv=2023-11-03&sr=b&rscc=private%2C%20max-age%3D300&rscd=attachment%3B%20filename%2A%3DUTF-8%27%27test%2520file.txt&rsct=text/plain&skoid=signed_oid&sktid=signed_tid&skt=2026-01-01T00%3A00%3A00Z&ske=2026-01-08T00%3A00%3A00Z&sks=b&skv=2023-11-03&sig=J%2BeToj0bKqL%2BPgOsk7EAx4jbtjicTqCAdKlGp3e5%2Bto%3D`,
      );
    }
  });

  test('the context overrides the download expiry', () => {
    // cloud_storage ir_attachment.py:103-107, read at cloud_storage_azure ir_attachment.py:100
    const overridden = planAzureDownloadInfo({
      ...input,
      context: { cloud_storage_download_url_time_to_expiry: 60 },
    });
    expect(overridden.kind).toBe('azure');
    if (overridden.kind === 'azure') {
      expect(overridden.downloadInfo.timeToExpiry).toBe(60);
      expect(overridden.downloadInfo.url).toContain('se=2026-01-01T00%3A01%3A00Z');
      expect(overridden.downloadInfo.url).toContain('rscc=private%2C%20max-age%3D60');
    }
  });

  test('a mimetype of false adds no content type', () => {
    // :108 self.mimetype or None
    const noMimetype = planAzureDownloadInfo({ ...input, mimetype: false as unknown as null });
    expect(noMimetype.kind).toBe('azure');
    if (noMimetype.kind === 'azure') {
      expect(noMimetype.downloadInfo.url).not.toContain('rsct=');
    }
  });

  test('an invalid URL is the Odoo ValidationError', () => {
    // :99 _get_cloud_storage_azure_info
    expect(planAzureDownloadInfo({ ...input, url: 'https://example.com/file.txt' })).toEqual({
      kind: 'error',
      error: 'invalid-url',
      message: 'https://example.com/file.txt is not a valid Azure Blob Storage URL.',
    });
  });
});

describe('planAzureUploadInfo', () => {
  const input = {
    provider: 'azure',
    url: blobUrl,
    mimetype: 'text/plain',
    userDelegationKey: DUMMY_USER_DELEGATION_KEY,
    now,
  };

  test('another provider delegates to super', () => {
    // :115-116
    expect(planAzureUploadInfo({ ...input, provider: 'google' })).toEqual({ kind: 'delegate' });
  });

  test('signs a create URL and returns the PUT request', () => {
    // :117-127
    expect(planAzureUploadInfo(input)).toEqual({
      kind: 'azure',
      uploadInfo: {
        url: `${blobUrl}?se=2026-01-01T00%3A05%3A00Z&sp=c&sv=2023-11-03&sr=b&skoid=signed_oid&sktid=signed_tid&skt=2026-01-01T00%3A00%3A00Z&ske=2026-01-08T00%3A00%3A00Z&sks=b&skv=2023-11-03&sig=4iP7CsHE4Q7JIp2VybzpfzJ0FYzTrKFkAWWWzWNVfYM%3D`,
        method: 'PUT',
        headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'text/plain' },
        responseStatus: 201,
      },
    });
  });

  test('no mimetype means no Content-Type header', () => {
    // :121-122
    const noMimetype = planAzureUploadInfo({ ...input, mimetype: null });
    expect(noMimetype.kind).toBe('azure');
    if (noMimetype.kind === 'azure') {
      expect(noMimetype.uploadInfo.headers).toEqual({ 'x-ms-blob-type': 'BlockBlob' });
    }
  });

  test('an invalid URL is the Odoo ValidationError', () => {
    expect(planAzureUploadInfo({ ...input, url: null })).toEqual({
      kind: 'error',
      error: 'invalid-url',
      message: 'False is not a valid Azure Blob Storage URL.',
    });
  });
});
