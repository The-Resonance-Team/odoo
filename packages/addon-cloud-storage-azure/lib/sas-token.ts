// Pure port of the shared access signature (SAS) builder.
// Source: odoo-old/addons/cloud_storage_azure/utils/cloud_storage_azure_utils.py
//   X_MS_VERSION                  :18
//   UserDelegationKey             :174-204
//   generate_blob_sas             :207-324
// The query-string assembly and signing live in sas-query.ts. The module
// signs in-process; no HTTP request is made. The user delegation key fetch
// (get_user_delegation_key, :331-...) is described in azure-auth.ts and its
// network calls are the caller's.
import { formatUtcDatetime } from './python';
import { BlobSharedAccessHelper, type SasUserDelegationKey } from './sas-query';

export { BLOB_QUERY_STRING_CONSTANTS, QUERY_STRING_CONSTANTS, signString } from './sas-query';

/** `X_MS_VERSION` (utils:18): the Azure Storage REST API version. */
export const X_MS_VERSION = '2023-11-03';

/**
 * `UserDelegationKey` (utils:174-204): the fields returned by Azure, kept as
 * plain strings. Odoo's snake_case attributes are camelCased here.
 */
export interface UserDelegationKey extends SasUserDelegationKey {
  signedOid: string | null;
  signedTid: string | null;
  signedStart: string | null;
  signedExpiry: string | null;
  signedService: string | null;
  signedVersion: string | null;
  value: string | null;
}

/** `UserDelegationKey()` (utils:197-204): every field starts as `None`. */
export function createUserDelegationKey(
  overrides: Partial<UserDelegationKey> = {},
): UserDelegationKey {
  return {
    signedOid: null,
    signedTid: null,
    signedStart: null,
    signedExpiry: null,
    signedService: null,
    signedVersion: null,
    value: null,
    ...overrides,
  };
}

/** The `generate_blob_sas` arguments (utils:207-224), camelCased. */
export interface GenerateBlobSasInput {
  readonly accountName: string;
  readonly containerName: string;
  readonly blobName: string;
  /** `str` account key, or a `UserDelegationKey` like Odoo's isinstance branch (utils:308-309). */
  readonly accountKey?: string | UserDelegationKey | null;
  readonly userDelegationKey?: UserDelegationKey | null;
  readonly permission?: string | null;
  readonly expiry?: Date | string | null;
  readonly start?: Date | string | null;
  readonly policyId?: string | null;
  readonly ip?: string | null;
  readonly protocol?: string | null;
  readonly cacheControl?: string | null;
  readonly contentDisposition?: string | null;
  readonly contentEncoding?: string | null;
  readonly contentLanguage?: string | null;
  readonly contentType?: string | null;
}

/** The `ValueError` cases of `generate_blob_sas` (utils:301-307). */
export type BlobSasErrorCode = 'expiry-required' | 'permission-required' | 'credential-required';

/** The exact `ValueError` texts of `generate_blob_sas` (utils:303-307). */
export const BLOB_SAS_ERROR_MESSAGES: Readonly<Record<BlobSasErrorCode, string>> = {
  'expiry-required': "'expiry' parameter must be provided when not using a stored access policy.",
  'permission-required':
    "'permission' parameter must be provided when not using a stored access policy.",
  'credential-required': 'Either user_delegation_key or account_key must be provided.',
};

/** A `ValueError` from `generate_blob_sas`, carrying its case as a code. */
export class BlobSasError extends Error {
  readonly code: BlobSasErrorCode;

  constructor(code: BlobSasErrorCode) {
    super(BLOB_SAS_ERROR_MESSAGES[code]);
    this.name = 'BlobSasError';
    this.code = code;
  }
}

/**
 * `generate_blob_sas` (utils:207-324): validate the arguments, add the base
 * parameters, policy id, resource, response header overrides and signature,
 * then serialize the query string. The account key or the user delegation
 * key signs the token; the returned token is the SAS.
 */
export function generateBlobSas(input: GenerateBlobSasInput): string {
  let userDelegationKey = input.userDelegationKey ?? null;
  let accountKey: string | null = null;
  if (typeof input.accountKey === 'string') {
    accountKey = input.accountKey;
  } else if (input.accountKey) {
    userDelegationKey = input.accountKey;
  }

  if (!input.policyId) {
    if (!input.expiry) {
      throw new BlobSasError('expiry-required');
    }
    if (!input.permission) {
      throw new BlobSasError('permission-required');
    }
  }
  if (!userDelegationKey && !accountKey) {
    throw new BlobSasError('credential-required');
  }

  const resourcePath = `${input.containerName}/${input.blobName}`;
  const sas = new BlobSharedAccessHelper();
  sas.addBase(
    input.permission,
    input.expiry,
    input.start,
    input.ip,
    input.protocol,
    X_MS_VERSION,
    formatUtcDatetime,
  );
  sas.addId(input.policyId);
  sas.addResource('b');
  sas.addOverrideResponseHeaders(input);
  sas.addResourceSignature(input.accountName, accountKey, resourcePath, userDelegationKey);
  return sas.getToken();
}
