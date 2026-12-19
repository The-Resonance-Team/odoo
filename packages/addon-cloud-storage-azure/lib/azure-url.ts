// Pure ports of the Azure Blob Storage URL handling.
// Source: odoo-old/addons/cloud_storage_azure/models/ir_attachment.py
//   _cloud_storage_azure_url_pattern :65-67
//   _get_cloud_storage_azure_info    :69-77
//   _generate_cloud_storage_azure_url :79-83
//   _generate_cloud_storage_azure_sas_url :85-87
// The ir.config_parameter reads at :80-82 and the user delegation key at :86
// are the caller's.
import { pythonQuote, pythonUnquote } from './python';

/** The host every Azure Blob Storage URL uses (ir_attachment.py:66). */
export const AZURE_BLOB_HOST = 'blob.core.windows.net';

/**
 * `_cloudstorage_azure_url_pattern` (ir_attachment.py:65-67), following the
 * Azure resource naming rules: a 3-24 character lowercase alphanumeric
 * account name, a 3-63 character lowercase container name that starts with a
 * letter or digit, and a non-empty blob name without a query string.
 */
export const AZURE_BLOB_URL_PATTERN =
  /^https:\/\/(?<accountName>[a-z\d]{3,24})\.blob\.core\.windows\.net\/(?<containerName>[a-z\d][a-z\d-]{2,62})\/(?<blobName>[^?]+)$/;

/** The blob coordinates parsed from an Azure URL (ir_attachment.py:73-77). */
export interface AzureBlobInfo {
  readonly accountName: string;
  readonly containerName: string;
  readonly blobName: string;
}

/**
 * `_get_cloud_storage_azure_info` (ir_attachment.py:69-77): fullmatch the
 * URL pattern and unquote the blob name. Returns `null` where Odoo raises a
 * ValidationError; `formatAzureBlobUrlError` renders its message.
 */
export function parseAzureBlobUrl(url: string | null | undefined): AzureBlobInfo | null {
  const match = AZURE_BLOB_URL_PATTERN.exec(url ?? '');
  if (!match?.groups) {
    return null;
  }
  const { accountName, containerName, blobName } = match.groups;
  return {
    accountName,
    containerName,
    blobName: pythonUnquote(blobName),
  };
}

/**
 * The ValidationError message of `_get_cloud_storage_azure_info`
 * (ir_attachment.py:72): `'%s is not a valid Azure Blob Storage URL.'`. Odoo
 * interpolates the field value, which is `False` for an unset Char field.
 */
export function formatAzureBlobUrlError(url: string | null | undefined): string {
  return `${url ?? 'False'} is not a valid Azure Blob Storage URL.`;
}

/**
 * `_generate_cloud_storage_azure_url` (ir_attachment.py:79-83):
 * `https://{account_name}.blob.core.windows.net/{container_name}/{quote(blob_name)}`.
 * The account and container names are inserted verbatim, as in Odoo.
 */
export function generateAzureBlobUrl(input: AzureBlobInfo): string {
  return `https://${input.accountName}.${AZURE_BLOB_HOST}/${input.containerName}/${pythonQuote(input.blobName)}`;
}

/**
 * `_generate_cloud_storage_azure_sas_url` (ir_attachment.py:85-87): the
 * unsigned blob URL plus the signed token.
 */
export function generateAzureSasUrl(blobUrl: string, token: string): string {
  return `${blobUrl}?${token}`;
}
