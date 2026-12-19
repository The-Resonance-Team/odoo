// Pure ports of the Azure provider configuration decisions.
// Source: odoo-old/addons/cloud_storage_azure/models/res_config_settings.py
//   _get_cloud_storage_configuration :45-56
//   _setup_cloud_storage_provider    :58-82
//   _check_cloud_storage_uninstallable :84-98
// and odoo-old/addons/cloud_storage_azure/__init__.py uninstall_hook :6-17.
// The ir.config_parameter reads and writes, the HTTP requests and the SQL are
// the caller's.
import { formatPythonDatetimeUtc } from './python';

/** The provider selection value added by the addon (res_config_settings.py:23). */
export const AZURE_PROVIDER = 'azure';

/**
 * The Azure settings fields and their `config_parameter` names
 * (res_config_settings.py:25-40), in the order the configuration dict is
 * built (res_config_settings.py:49-55).
 */
export const AZURE_CONFIGURATION_PARAMETERS = {
  container_name: 'cloud_storage_azure_container_name',
  account_name: 'cloud_storage_azure_account_name',
  tenant_id: 'cloud_storage_azure_tenant_id',
  client_id: 'cloud_storage_azure_client_id',
  client_secret: 'cloud_storage_azure_client_secret',
} as const;

/**
 * The parameters removed on uninstall (`__init__.py:11-17`) and neutralized
 * (`data/neutralize.sql:1-7`), in the uninstall hook's order.
 */
export const AZURE_UNINSTALL_PARAMETER_KEYS = [
  'cloud_storage_azure_container_name',
  'cloud_storage_azure_account_name',
  'cloud_storage_azure_tenant_id',
  'cloud_storage_azure_client_id',
  'cloud_storage_azure_client_secret',
] as const;

/** The credential and container values read from the settings (res_config_settings.py:49-55). */
export interface AzureConfigurationValues {
  readonly containerName?: string | null;
  readonly accountName?: string | null;
  readonly tenantId?: string | null;
  readonly clientId?: string | null;
  readonly clientSecret?: string | null;
}

/**
 * `_get_cloud_storage_configuration` (res_config_settings.py:45-56): another
 * provider delegates to `super()`; Azure returns its five values only when
 * all of them are set, otherwise `{}`. The provider string values are the
 * `ir.config_parameter` values.
 */
export type AzureConfigurationPlan =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'azure'; readonly configuration: Readonly<Record<string, string>> };

export function planAzureConfiguration(
  provider: string | null | undefined,
  values: AzureConfigurationValues,
): AzureConfigurationPlan {
  if (provider !== AZURE_PROVIDER) {
    return { kind: 'delegate' };
  }
  const configuration: Record<string, string> = {
    container_name: values.containerName ?? '',
    account_name: values.accountName ?? '',
    tenant_id: values.tenantId ?? '',
    client_id: values.clientId ?? '',
    client_secret: values.clientSecret ?? '',
  };
  return {
    kind: 'azure',
    configuration: Object.values(configuration).every(Boolean) ? configuration : {},
  };
}

/** The blob the setup permission checks use (res_config_settings.py:62-68). */
export interface AzureSetupBlobInfo {
  readonly accountName: string;
  readonly containerName: string;
  readonly blobName: string;
}

/**
 * `_setup_cloud_storage_provider` (res_config_settings.py:62-68): a blob name
 * `0/{now}.txt`, unique so a previous test blob is not overwritten.
 */
export function buildSetupBlobInfo(input: {
  readonly accountName: string | null | undefined;
  readonly containerName: string | null | undefined;
  readonly now: Date;
}): AzureSetupBlobInfo {
  return {
    accountName: input.accountName ?? '',
    containerName: input.containerName ?? '',
    blobName: `0/${formatPythonDatetimeUtc(input.now)}.txt`,
  };
}

/** The two setup error cases (res_config_settings.py:74-82). */
export type SetupProviderErrorCode = 'upload-not-allowed' | 'download-not-allowed';

/** The English source of each setup error; the response text is appended after a newline. */
export const SETUP_PROVIDER_ERROR_MESSAGES: Readonly<Record<SetupProviderErrorCode, string>> = {
  'upload-not-allowed': 'The connection string is not allowed to upload blobs to the container.',
  'download-not-allowed':
    'The connection string is not allowed to download blobs from the container.',
};

/** A setup HTTP response reduced to what the check reads. */
export interface SetupProviderResponse {
  readonly statusCode: number;
  readonly text: string;
}

/**
 * `_setup_cloud_storage_provider` (res_config_settings.py:70-82): the upload
 * must answer 201 and the download 200; the first failure raises a
 * ValidationError with the response text.
 */
export function planSetupProviderResponses(input: {
  readonly upload: SetupProviderResponse;
  readonly download: SetupProviderResponse;
}): {
  readonly error: { readonly code: SetupProviderErrorCode; readonly message: string } | null;
} {
  if (input.upload.statusCode !== 201) {
    return {
      error: {
        code: 'upload-not-allowed',
        message: `${SETUP_PROVIDER_ERROR_MESSAGES['upload-not-allowed']}\n${input.upload.text}`,
      },
    };
  }
  if (input.download.statusCode !== 200) {
    return {
      error: {
        code: 'download-not-allowed',
        message: `${SETUP_PROVIDER_ERROR_MESSAGES['download-not-allowed']}\n${input.download.text}`,
      },
    };
  }
  return { error: null };
}

/** The URL shape the uninstall check looks for (res_config_settings.py:93). */
export const AZURE_ATTACHMENT_URL_LIKE_PATTERN = 'https://%.blob.core.windows.net/%';

/** The UserError raised when Azure attachments remain (res_config_settings.py:98). */
export const AZURE_ATTACHMENTS_IN_USE_MESSAGE =
  'Some Azure attachments are in use, please migrate their cloud storages before disable this module';

/**
 * `_check_cloud_storage_uninstallable` (res_config_settings.py:84-98): another
 * provider delegates to `super()`; Azure runs its SQL and raises when any
 * cloud attachment URL is an Azure blob URL. The query is the caller's.
 */
export type UninstallableCheckPlan =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'ok' }
  | {
      readonly kind: 'error';
      readonly error: 'azure-attachments-in-use';
      readonly message: string;
    };

export function planUninstallableCheck(input: {
  readonly provider: string | null | undefined;
  readonly hasAzureAttachments: boolean;
}): UninstallableCheckPlan {
  if (input.provider !== AZURE_PROVIDER) {
    return { kind: 'delegate' };
  }
  if (input.hasAzureAttachments) {
    return {
      kind: 'error',
      error: 'azure-attachments-in-use',
      message: AZURE_ATTACHMENTS_IN_USE_MESSAGE,
    };
  }
  return { kind: 'ok' };
}

/**
 * The uninstall hook (`__init__.py:6-17`): when the provider is Azure, check
 * for remaining attachments (which can stop the uninstall) and clear the
 * provider; the five Azure parameters are always removed.
 */
export type UninstallPlan =
  | { readonly kind: 'error'; readonly error: 'azure-attachments-in-use'; readonly message: string }
  | {
      readonly kind: 'plan';
      readonly clearProvider: boolean;
      readonly parameterKeys: readonly string[];
    };

export function planUninstall(input: {
  readonly provider: string | null | undefined;
  readonly hasAzureAttachments: boolean;
}): UninstallPlan {
  const check = planUninstallableCheck(input);
  if (check.kind === 'error') {
    return check;
  }
  return {
    kind: 'plan',
    clearProvider: input.provider === AZURE_PROVIDER,
    parameterKeys: AZURE_UNINSTALL_PARAMETER_KEYS,
  };
}
