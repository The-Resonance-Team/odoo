import { describe, expect, test } from 'bun:test';

import {
  AZURE_ATTACHMENTS_IN_USE_MESSAGE,
  AZURE_ATTACHMENT_URL_LIKE_PATTERN,
  AZURE_CONFIGURATION_PARAMETERS,
  AZURE_UNINSTALL_PARAMETER_KEYS,
  SETUP_PROVIDER_ERROR_MESSAGES,
  buildSetupBlobInfo,
  planAzureConfiguration,
  planSetupProviderResponses,
  planUninstall,
  planUninstallableCheck,
} from '../index';

// Odoo 20 source: addons/cloud_storage_azure/models/res_config_settings.py
// :45-82 and addons/cloud_storage_azure/__init__.py:6-17. There is no Odoo
// unit test for these methods, so the expected values are read from the source
// and its SQL.

const values = {
  containerName: 'container-name',
  accountName: 'accountname',
  tenantId: 'tenantid',
  clientId: 'clientid',
  clientSecret: 'secret',
};

describe('AZURE_CONFIGURATION_PARAMETERS', () => {
  test('maps every field to its config parameter', () => {
    // res_config_settings.py:25-40
    expect(AZURE_CONFIGURATION_PARAMETERS).toEqual({
      container_name: 'cloud_storage_azure_container_name',
      account_name: 'cloud_storage_azure_account_name',
      tenant_id: 'cloud_storage_azure_tenant_id',
      client_id: 'cloud_storage_azure_client_id',
      client_secret: 'cloud_storage_azure_client_secret',
    });
  });
});

describe('planAzureConfiguration', () => {
  test('another provider delegates to super', () => {
    // :47-48
    expect(planAzureConfiguration('google', values)).toEqual({ kind: 'delegate' });
    expect(planAzureConfiguration(null, values)).toEqual({ kind: 'delegate' });
  });

  test('a complete Azure configuration is returned', () => {
    // :49-56
    expect(planAzureConfiguration('azure', values)).toEqual({
      kind: 'azure',
      configuration: {
        container_name: 'container-name',
        account_name: 'accountname',
        tenant_id: 'tenantid',
        client_id: 'clientid',
        client_secret: 'secret',
      },
    });
  });

  test('one missing value empties the whole configuration', () => {
    // :56 all(configuration.values())
    expect(planAzureConfiguration('azure', { ...values, clientSecret: '' })).toEqual({
      kind: 'azure',
      configuration: {},
    });
    expect(planAzureConfiguration('azure', { ...values, containerName: null })).toEqual({
      kind: 'azure',
      configuration: {},
    });
  });
});

describe('buildSetupBlobInfo', () => {
  test('uses a unique 0/{datetime}.txt blob name', () => {
    // res_config_settings.py:62-68
    expect(
      buildSetupBlobInfo({
        accountName: 'accountname',
        containerName: 'container-name',
        now: new Date('2026-01-01T00:00:00.123Z'),
      }),
    ).toEqual({
      accountName: 'accountname',
      containerName: 'container-name',
      blobName: '0/2026-01-01 00:00:00.123000+00:00.txt',
    });
  });
});

describe('planSetupProviderResponses', () => {
  const ok = { statusCode: 201, text: '' };
  const downloadOk = { statusCode: 200, text: '' };

  test('201 then 200 is accepted', () => {
    // :70-82
    expect(planSetupProviderResponses({ upload: ok, download: downloadOk })).toEqual({
      error: null,
    });
  });

  test('an upload response other than 201 raises with its text', () => {
    // :74-75
    expect(
      planSetupProviderResponses({
        upload: { statusCode: 403, text: 'denied' },
        download: downloadOk,
      }),
    ).toEqual({
      error: {
        code: 'upload-not-allowed',
        message: 'The connection string is not allowed to upload blobs to the container.\ndenied',
      },
    });
    expect(SETUP_PROVIDER_ERROR_MESSAGES['upload-not-allowed']).toBe(
      'The connection string is not allowed to upload blobs to the container.',
    );
  });

  test('a download response other than 200 raises with its text', () => {
    // :81-82
    expect(
      planSetupProviderResponses({
        upload: ok,
        download: { statusCode: 404, text: 'missing' },
      }),
    ).toEqual({
      error: {
        code: 'download-not-allowed',
        message:
          'The connection string is not allowed to download blobs from the container.\nmissing',
      },
    });
  });
});

describe('planUninstallableCheck', () => {
  test('another provider delegates to super', () => {
    // :85-86
    expect(planUninstallableCheck({ provider: 'google', hasAzureAttachments: true })).toEqual({
      kind: 'delegate',
    });
  });

  test('no Azure attachment is uninstallable', () => {
    // :87-97 no row
    expect(planUninstallableCheck({ provider: 'azure', hasAzureAttachments: false })).toEqual({
      kind: 'ok',
    });
  });

  test('an Azure attachment raises the UserError', () => {
    // :97-98
    expect(planUninstallableCheck({ provider: 'azure', hasAzureAttachments: true })).toEqual({
      kind: 'error',
      error: 'azure-attachments-in-use',
      message: AZURE_ATTACHMENTS_IN_USE_MESSAGE,
    });
    expect(AZURE_ATTACHMENTS_IN_USE_MESSAGE).toBe(
      'Some Azure attachments are in use, please migrate their cloud storages before disable this module',
    );
  });

  test('the SQL looks for Azure blob URLs of cloud attachments', () => {
    // :88-95
    expect(AZURE_ATTACHMENT_URL_LIKE_PATTERN).toBe('https://%.blob.core.windows.net/%');
  });
});

describe('planUninstall', () => {
  test('the Azure provider is checked and cleared, and five parameters removed', () => {
    // __init__.py:6-17
    expect(planUninstall({ provider: 'azure', hasAzureAttachments: false })).toEqual({
      kind: 'plan',
      clearProvider: true,
      parameterKeys: [
        'cloud_storage_azure_container_name',
        'cloud_storage_azure_account_name',
        'cloud_storage_azure_tenant_id',
        'cloud_storage_azure_client_id',
        'cloud_storage_azure_client_secret',
      ],
    });
    expect(AZURE_UNINSTALL_PARAMETER_KEYS).toHaveLength(5);
  });

  test('another provider is not cleared but its Azure parameters still are', () => {
    // :8-10 skipped, :11-17 always runs
    expect(planUninstall({ provider: 'google', hasAzureAttachments: false })).toEqual({
      kind: 'plan',
      clearProvider: false,
      parameterKeys: AZURE_UNINSTALL_PARAMETER_KEYS,
    });
  });

  test('remaining Azure attachments stop the uninstall', () => {
    // :8-9 the check raises before the provider is cleared
    expect(planUninstall({ provider: 'azure', hasAzureAttachments: true })).toEqual({
      kind: 'error',
      error: 'azure-attachments-in-use',
      message: AZURE_ATTACHMENTS_IN_USE_MESSAGE,
    });
  });
});
