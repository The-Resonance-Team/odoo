// Pure port of the SAS query-string builder.
// Source: odoo-old/addons/cloud_storage_azure/utils/cloud_storage_azure_utils.py
//   sign_string               :21-27
//   QueryStringConstants      :34-60
//   BlobQueryStringConstants  :63-64
//   _BlobSharedAccessHelper   :67-171
// This module is internal to the package: sas-token.ts exposes the public
// generateBlobSas entry point.
import { createHmac } from 'node:crypto';

import { pythonQuote } from './python';

/** `QueryStringConstants` (utils:34-60): the SAS query parameter names. */
export const QUERY_STRING_CONSTANTS = {
  SIGNED_SIGNATURE: 'sig',
  SIGNED_PERMISSION: 'sp',
  SIGNED_START: 'st',
  SIGNED_EXPIRY: 'se',
  SIGNED_RESOURCE: 'sr',
  SIGNED_IDENTIFIER: 'si',
  SIGNED_IP: 'sip',
  SIGNED_PROTOCOL: 'spr',
  SIGNED_VERSION: 'sv',
  SIGNED_CACHE_CONTROL: 'rscc',
  SIGNED_CONTENT_DISPOSITION: 'rscd',
  SIGNED_CONTENT_ENCODING: 'rsce',
  SIGNED_CONTENT_LANGUAGE: 'rscl',
  SIGNED_CONTENT_TYPE: 'rsct',
  SIGNED_OID: 'skoid',
  SIGNED_TID: 'sktid',
  SIGNED_KEY_START: 'skt',
  SIGNED_KEY_EXPIRY: 'ske',
  SIGNED_KEY_SERVICE: 'sks',
  SIGNED_KEY_VERSION: 'skv',
  SIGNED_ENCRYPTION_SCOPE: 'ses',
  // for ADLS
  SIGNED_AUTHORIZED_OID: 'saoid',
  SIGNED_UNAUTHORIZED_OID: 'suoid',
  SIGNED_CORRELATION_ID: 'scid',
} as const;

/** `BlobQueryStringConstants` (utils:63-64). */
export const BLOB_QUERY_STRING_CONSTANTS = {
  SIGNED_TIMESTAMP: 'snapshot',
} as const;

/**
 * `sign_string` (utils:21-27): base64-decode the key, HMAC-SHA256 the string
 * to sign, then base64-encode the digest.
 */
export function signString(keyBase64: string, stringToSign: string): string {
  return createHmac('sha256', Buffer.from(keyBase64, 'base64'))
    .update(stringToSign)
    .digest('base64');
}

/** The subset of a user delegation key the signature reads (utils:125-165). */
export interface SasUserDelegationKey {
  readonly signedOid: string | null;
  readonly signedTid: string | null;
  readonly signedStart: string | null;
  readonly signedExpiry: string | null;
  readonly signedService: string | null;
  readonly signedVersion: string | null;
  readonly value: string | null;
}

/**
 * `_BlobSharedAccessHelper` (utils:67-171): builds the query string in
 * insertion order and signs it.
 */
export class BlobSharedAccessHelper {
  private readonly query = new Map<string, string>();

  /** `_add_query` (utils:71-73): only truthy values are kept, stringified. */
  private addQuery(name: string, value: unknown): void {
    if (value) {
      this.query.set(name, String(value));
    }
  }

  /** `get_value_to_append` (utils:75-77): the value plus a newline, empty when absent. */
  private valueToAppend(name: string): string {
    return `${this.query.get(name) || ''}\n`;
  }

  /** `add_base` (utils:79-91): dates are formatted first, then only truthy values are added. */
  addBase(
    permission: string | null | undefined,
    expiry: Date | string | null | undefined,
    start: Date | string | null | undefined,
    ip: string | null | undefined,
    protocol: string | null | undefined,
    xMsVersion: string,
    formatDate: (value: Date) => string,
  ): void {
    const startValue = start instanceof Date ? formatDate(start) : start;
    const expiryValue = expiry instanceof Date ? formatDate(expiry) : expiry;
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_START, startValue);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_EXPIRY, expiryValue);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_PERMISSION, permission);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_IP, ip);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_PROTOCOL, protocol);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_VERSION, xMsVersion);
  }

  /** `add_resource` (utils:93-94). */
  addResource(resource: string): void {
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_RESOURCE, resource);
  }

  /** `add_id` (utils:96-97). */
  addId(policyId: string | null | undefined): void {
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_IDENTIFIER, policyId);
  }

  /** `add_override_response_headers` (utils:99-108). */
  addOverrideResponseHeaders(headers: {
    cacheControl?: string | null;
    contentDisposition?: string | null;
    contentEncoding?: string | null;
    contentLanguage?: string | null;
    contentType?: string | null;
  }): void {
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_CACHE_CONTROL, headers.cacheControl);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_DISPOSITION, headers.contentDisposition);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_ENCODING, headers.contentEncoding);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_LANGUAGE, headers.contentLanguage);
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_TYPE, headers.contentType);
  }

  /** `add_resource_signature` (utils:110-165): the ordered string to sign, then `sig`. */
  addResourceSignature(
    accountName: string,
    accountKey: string | null,
    path: string,
    userDelegationKey: SasUserDelegationKey | null,
  ): void {
    const canonicalizedResource = `/blob/${accountName}${path.startsWith('/') ? path : `/${path}`}\n`;
    let stringToSign =
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_PERMISSION) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_START) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_EXPIRY) +
      canonicalizedResource;

    if (userDelegationKey !== null) {
      this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_OID, userDelegationKey.signedOid);
      this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_TID, userDelegationKey.signedTid);
      this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_KEY_START, userDelegationKey.signedStart);
      this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_KEY_EXPIRY, userDelegationKey.signedExpiry);
      this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_KEY_SERVICE, userDelegationKey.signedService);
      this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_KEY_VERSION, userDelegationKey.signedVersion);
      stringToSign +=
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_OID) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_TID) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_KEY_START) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_KEY_EXPIRY) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_KEY_SERVICE) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_KEY_VERSION) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_AUTHORIZED_OID) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_UNAUTHORIZED_OID) +
        this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_CORRELATION_ID);
    } else {
      stringToSign += this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_IDENTIFIER);
    }

    stringToSign +=
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_IP) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_PROTOCOL) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_VERSION) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_RESOURCE) +
      this.valueToAppend(BLOB_QUERY_STRING_CONSTANTS.SIGNED_TIMESTAMP) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_ENCRYPTION_SCOPE) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_CACHE_CONTROL) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_DISPOSITION) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_ENCODING) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_LANGUAGE) +
      this.valueToAppend(QUERY_STRING_CONSTANTS.SIGNED_CONTENT_TYPE);

    // remove the trailing newline
    if (stringToSign.endsWith('\n')) {
      stringToSign = stringToSign.slice(0, -1);
    }

    const signingKey = userDelegationKey === null ? accountKey : userDelegationKey.value;
    if (typeof signingKey !== 'string') {
      throw new Error('The signing key is missing');
    }
    this.addQuery(QUERY_STRING_CONSTANTS.SIGNED_SIGNATURE, signString(signingKey, stringToSign));
  }

  /** `get_token` (utils:167-171): `name=quote(value)` in insertion order, snapshot excluded. */
  getToken(): string {
    const exclude: readonly string[] = [BLOB_QUERY_STRING_CONSTANTS.SIGNED_TIMESTAMP];
    return [...this.query.entries()]
      .filter(([name, value]) => value !== null && !exclude.includes(name))
      .map(([name, value]) => `${name}=${pythonQuote(value)}`)
      .join('&');
  }
}
