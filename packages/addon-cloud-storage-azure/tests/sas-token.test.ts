import { describe, expect, test } from 'bun:test';

import {
  BLOB_SAS_ERROR_MESSAGES,
  BlobSasError,
  X_MS_VERSION,
  generateBlobSas,
  signString,
} from '../index';
import { DUMMY_USER_DELEGATION_KEY } from './fixtures';

// Odoo 20 source: addons/cloud_storage_azure/utils/cloud_storage_azure_utils.py
// :18,21-27,34-171,174-204,207-324. The expected tokens and signatures were
// produced by running the Odoo helpers (with the Azure library types replaced
// by the same plain objects) on these inputs.

describe('constants', () => {
  test('the Azure REST API version', () => {
    // :18
    expect(X_MS_VERSION).toBe('2023-11-03');
  });
});

describe('signString', () => {
  test('is base64(HMAC-SHA256(base64decode(key), value))', () => {
    // :21-27; key c2VjcmV0 is 'secret'
    expect(signString('c2VjcmV0', 'hello')).toBe('iKqz7ejTrflNJquQ07r9SiCDBww7zOnAFO4EpEOEfAs=');
  });
});

describe('generateBlobSas', () => {
  test('a user delegation key download token', () => {
    // :207-324, the Odoo download info arguments (ir_attachment.py:103-110)
    expect(
      generateBlobSas({
        accountName: 'accountname',
        containerName: 'container-name',
        blobName: '1/uuid/test file.txt',
        userDelegationKey: DUMMY_USER_DELEGATION_KEY,
        permission: 'r',
        expiry: '2026-01-01T01:00:00Z',
        cacheControl: 'private, max-age=300',
        contentType: 'text/plain',
        contentDisposition: "attachment; filename*=UTF-8''test%20file.txt",
      }),
    ).toBe(
      'se=2026-01-01T01%3A00%3A00Z&sp=r&sv=2023-11-03&sr=b&rscc=private%2C%20max-age%3D300&rscd=attachment%3B%20filename%2A%3DUTF-8%27%27test%2520file.txt&rsct=text/plain&skoid=signed_oid&sktid=signed_tid&skt=2026-01-01T00%3A00%3A00Z&ske=2026-01-08T00%3A00%3A00Z&sks=b&skv=2023-11-03&sig=hb466ziM1yhw6YkT8n8oxH2bEE%2BaCwwJfWDgDg2hpyc%3D',
    );
  });

  test('a user delegation key upload token', () => {
    // :207-324, the Odoo upload info arguments (ir_attachment.py:119)
    expect(
      generateBlobSas({
        accountName: 'accountname',
        containerName: 'container-name',
        blobName: '1/uuid/test file.txt',
        userDelegationKey: DUMMY_USER_DELEGATION_KEY,
        permission: 'c',
        expiry: '2026-01-01T01:00:00Z',
      }),
    ).toBe(
      'se=2026-01-01T01%3A00%3A00Z&sp=c&sv=2023-11-03&sr=b&skoid=signed_oid&sktid=signed_tid&skt=2026-01-01T00%3A00%3A00Z&ske=2026-01-08T00%3A00%3A00Z&sks=b&skv=2023-11-03&sig=JUCHf%2B9Fi6Ed6kc2ya/4J5jvDv8TTpP9D8MvJwm7DNw%3D',
    );
  });

  test('an account key token with start, ip and protocol', () => {
    // :207-324 with account_key instead of a user delegation key (:306-309)
    expect(
      generateBlobSas({
        accountName: 'accountname',
        containerName: 'container-name',
        blobName: 'dir/blob.txt',
        accountKey: 'c2VjcmV0',
        permission: 'r',
        expiry: '2026-01-01T01:00:00Z',
        start: '2025-12-31T00:00:00Z',
        ip: '168.1.5.60-168.1.5.70',
        protocol: 'https',
      }),
    ).toBe(
      'st=2025-12-31T00%3A00%3A00Z&se=2026-01-01T01%3A00%3A00Z&sp=r&sip=168.1.5.60-168.1.5.70&spr=https&sv=2023-11-03&sr=b&sig=RlJYVyTMdkCTGlzZVVHT2sOB3GHG9KFAMAJqb8/P2UQ%3D',
    );
  });

  test('a stored access policy token', () => {
    // :301-302 skips the expiry and permission checks with a policy id
    expect(
      generateBlobSas({
        accountName: 'accountname',
        containerName: 'container-name',
        blobName: 'blob.txt',
        accountKey: 'c2VjcmV0',
        policyId: 'policy-1',
      }),
    ).toBe('sv=2023-11-03&si=policy-1&sr=b&sig=378yYv9mBej7ChYokI0se/s3tvYIziCWvO8iAECTgKM%3D');
  });

  test('a Date expiry is formatted like _to_utc_datetime', () => {
    // :79-84, :30-31
    const withDate = generateBlobSas({
      accountName: 'accountname',
      containerName: 'container-name',
      blobName: 'blob.txt',
      accountKey: 'c2VjcmV0',
      permission: 'r',
      expiry: new Date('2026-01-01T01:00:00Z'),
    });
    const withString = generateBlobSas({
      accountName: 'accountname',
      containerName: 'container-name',
      blobName: 'blob.txt',
      accountKey: 'c2VjcmV0',
      permission: 'r',
      expiry: '2026-01-01T01:00:00Z',
    });
    expect(withDate).toBe(withString);
    expect(withDate).toContain('se=2026-01-01T01%3A00%3A00Z');
  });

  test('a UserDelegationKey passed as accountKey is used as the delegation key', () => {
    // :308-309 isinstance(account_key, UserDelegationKey)
    expect(
      generateBlobSas({
        accountName: 'accountname',
        containerName: 'container-name',
        blobName: 'blob.txt',
        accountKey: DUMMY_USER_DELEGATION_KEY,
        permission: 'r',
        expiry: '2026-01-01T01:00:00Z',
      }),
    ).toContain('skoid=signed_oid');
  });

  test('missing expiry, permission or credential raise the Odoo ValueErrors', () => {
    // :301-307
    const base = {
      accountName: 'accountname',
      containerName: 'container-name',
      blobName: 'blob.txt',
      userDelegationKey: DUMMY_USER_DELEGATION_KEY,
    };
    expect(() => generateBlobSas(base)).toThrow(new BlobSasError('expiry-required'));
    expect(() => generateBlobSas({ ...base, expiry: '2026-01-01T01:00:00Z' })).toThrow(
      new BlobSasError('permission-required'),
    );
    expect(() =>
      generateBlobSas({ ...base, expiry: '2026-01-01T01:00:00Z', permission: 'r' }),
    ).not.toThrow();
    expect(() =>
      generateBlobSas({
        accountName: 'a',
        containerName: 'c',
        blobName: 'b',
        permission: 'r',
        expiry: 'x',
      }),
    ).toThrow(new BlobSasError('credential-required'));
  });

  test('the error messages are the exact Odoo texts', () => {
    // :303-307
    expect(BLOB_SAS_ERROR_MESSAGES['expiry-required']).toBe(
      "'expiry' parameter must be provided when not using a stored access policy.",
    );
    expect(BLOB_SAS_ERROR_MESSAGES['permission-required']).toBe(
      "'permission' parameter must be provided when not using a stored access policy.",
    );
    expect(BLOB_SAS_ERROR_MESSAGES['credential-required']).toBe(
      'Either user_delegation_key or account_key must be provided.',
    );
  });
});
