import { describe, expect, test } from 'bun:test';

import {
  AZURE_BLOB_URL_PATTERN,
  formatAzureBlobUrlError,
  generateAzureBlobUrl,
  generateAzureSasUrl,
  parseAzureBlobUrl,
} from '../index';

// Odoo 20 source: addons/cloud_storage_azure/models/ir_attachment.py:65-87.
// Odoo test: addons/cloud_storage_azure/tests/test_cloud_storage_azure.py
//   test_azure_url_validation.

const mkUrl = (accountName = 'admin', containerName = 'odoo-container', fileName = 'test.txt') =>
  `https://${accountName}.blob.core.windows.net/${containerName}/${fileName}`;

describe('parseAzureBlobUrl', () => {
  test('parses a valid URL like Odoo test_azure_url_validation', () => {
    // :69-77
    expect(parseAzureBlobUrl(mkUrl('accountname', 'container-name'))).toEqual({
      accountName: 'accountname',
      containerName: 'container-name',
      blobName: 'test.txt',
    });
    expect(parseAzureBlobUrl(mkUrl('admin4lyfe', '1-c-o-n-t-a-i-n-e-r'))).toEqual({
      accountName: 'admin4lyfe',
      containerName: '1-c-o-n-t-a-i-n-e-r',
      blobName: 'test.txt',
    });
  });

  test('rejects invalid account names', () => {
    // :66 [a-z\d]{3,24}
    expect(parseAzureBlobUrl(mkUrl('LOWERCASEONLY'))).toBeNull();
    expect(parseAzureBlobUrl(mkUrl('no-hyphens'))).toBeNull();
    expect(parseAzureBlobUrl(mkUrl('no_underscores'))).toBeNull();
    expect(parseAzureBlobUrl(mkUrl('ab'))).toBeNull();
    expect(parseAzureBlobUrl(mkUrl('a'.repeat(25)))).toBeNull();
  });

  test('rejects invalid container names', () => {
    // :66 [a-z\d][a-z\d-]{2,62}
    expect(parseAzureBlobUrl(mkUrl('accountname', 'LOWERCASEONLY'))).toBeNull();
    expect(parseAzureBlobUrl(mkUrl('accountname', '-no-starting-hyphens'))).toBeNull();
    expect(parseAzureBlobUrl(mkUrl('accountname', 'no_underscores'))).toBeNull();
    expect(parseAzureBlobUrl(mkUrl('accountname', 'ab'))).toBeNull();
  });

  test('rejects a query string and a missing blob name', () => {
    // :66 blob_name is [^?]+
    expect(parseAzureBlobUrl(mkUrl('accountname', 'container-name') + '?sig=x')).toBeNull();
    expect(
      parseAzureBlobUrl('https://accountname.blob.core.windows.net/container-name/'),
    ).toBeNull();
    expect(parseAzureBlobUrl('')).toBeNull();
    expect(parseAzureBlobUrl(null)).toBeNull();
    expect(parseAzureBlobUrl(undefined)).toBeNull();
  });

  test('unquotes the blob name', () => {
    // :76 unquote(match['blob_name'])
    expect(
      parseAzureBlobUrl(mkUrl('accountname', 'container-name', 'dir%2Ffile%20name.txt')),
    ).toEqual({
      accountName: 'accountname',
      containerName: 'container-name',
      blobName: 'dir/file name.txt',
    });
  });

  test('the exported pattern is the source pattern', () => {
    expect(AZURE_BLOB_URL_PATTERN.source).toContain('blob\\.core\\.windows\\.net');
    expect(AZURE_BLOB_URL_PATTERN.test(mkUrl('accountname', 'container-name'))).toBe(true);
  });
});

describe('formatAzureBlobUrlError', () => {
  test('is the Odoo ValidationError message', () => {
    // :72 '%s is not a valid Azure Blob Storage URL.'
    expect(formatAzureBlobUrlError('https://example.com/x')).toBe(
      'https://example.com/x is not a valid Azure Blob Storage URL.',
    );
  });

  test('an unset Char field prints False like Odoo', () => {
    expect(formatAzureBlobUrlError(null)).toBe('False is not a valid Azure Blob Storage URL.');
  });
});

describe('URL generation', () => {
  test('quotes the blob name but keeps its slashes', () => {
    // :83 f'https://{account_name}.blob.core.windows.net/{container_name}/{quote(blob_name)}'
    expect(
      generateAzureBlobUrl({
        accountName: 'accountname',
        containerName: 'container-name',
        blobName: '1/uuid/test file.txt',
      }),
    ).toBe('https://accountname.blob.core.windows.net/container-name/1/uuid/test%20file.txt');
  });

  test('appends the SAS token with a question mark', () => {
    // :85-87
    expect(generateAzureSasUrl('https://accountname.blob.core.windows.net/c/b', 'sig=x')).toBe(
      'https://accountname.blob.core.windows.net/c/b?sig=x',
    );
  });
});
