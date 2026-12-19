import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
  SET_CLOUD_STORAGE_VALUES_ERROR_MESSAGES,
  type SetCloudStorageValuesInput,
  hasCloudStorageConfiguration,
  minFileSizeBytes,
  minFileSizeMegabytes,
  planSetCloudStorageValues,
  selectProviderConfiguration,
} from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage/models/res_config_settings.py
// Lines are cited per assertion. There is no Odoo unit test for these
// helpers, so the expected values are read from the source.

function valuesInput(
  overrides: Partial<SetCloudStorageValuesInput> = {},
): SetCloudStorageValuesInput {
  return {
    providerBefore: null,
    provider: null,
    configurationBefore: {},
    configurationAfter: {},
    minFileSizeMb: 20,
    uploadRecordAttachments: false,
    ...overrides,
  };
}

describe('minFileSizeMegabytes', () => {
  test('shows the stored byte size in MB', () => {
    // :68 ICP.get_int('cloud_storage_min_file_size', DEFAULT) / 1000000
    expect(minFileSizeMegabytes(12_345_678)).toBe(12.345678);
  });

  test('falls back to the 20MB default when the parameter is unset', () => {
    // :36 default=DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE, :6
    expect(DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE).toBe(20_000_000);
    expect(minFileSizeMegabytes(undefined)).toBe(20);
    expect(minFileSizeMegabytes(null)).toBe(20);
  });
});

describe('minFileSizeBytes', () => {
  test('writes the MB field back as bytes', () => {
    // :77 int(self.cloud_storage_min_file_size_mb * 1000000)
    expect(minFileSizeBytes(20)).toBe(20_000_000);
    expect(minFileSizeBytes(12.345678)).toBe(12_345_678);
  });

  test('truncates toward zero like int()', () => {
    expect(minFileSizeBytes(0.0000009)).toBe(0);
  });
});

describe('hasCloudStorageConfiguration', () => {
  test('is bool(dict)', () => {
    // :73-74 and discuss_channel.py:11
    expect(hasCloudStorageConfiguration({})).toBe(false);
    expect(hasCloudStorageConfiguration({ bucket_name: 'b' })).toBe(true);
  });
});

describe('planSetCloudStorageValues', () => {
  test('no provider, no configuration and no upload flag is quiet', () => {
    expect(planSetCloudStorageValues(valuesInput())).toEqual({
      checkUninstallable: false,
      minFileSize: 20_000_000,
      error: null,
      setupProvider: false,
      clearUploadRecordAttachments: false,
    });
  });

  test('a previous provider that differs is checked before saving', () => {
    // :75-76
    expect(
      planSetCloudStorageValues(valuesInput({ providerBefore: 'azure', provider: 'google' }))
        .checkUninstallable,
    ).toBe(true);
    expect(
      planSetCloudStorageValues(valuesInput({ providerBefore: 'azure', provider: null }))
        .checkUninstallable,
    ).toBe(true);
    expect(
      planSetCloudStorageValues(valuesInput({ providerBefore: 'azure', provider: 'azure' }))
        .checkUninstallable,
    ).toBe(false);
    expect(
      planSetCloudStorageValues(valuesInput({ providerBefore: null, provider: 'azure' }))
        .checkUninstallable,
    ).toBe(false);
  });

  test('a provider without a configuration raises and stops the save', () => {
    // :80-81; the raise happens before :82-85
    expect(
      planSetCloudStorageValues(valuesInput({ provider: 'google', uploadRecordAttachments: true })),
    ).toEqual({
      checkUninstallable: false,
      minFileSize: 20_000_000,
      error: 'configure-cloud-storage',
      setupProvider: false,
      clearUploadRecordAttachments: false,
    });
    expect(SET_CLOUD_STORAGE_VALUES_ERROR_MESSAGES['configure-cloud-storage']).toBe(
      'Please configure the Cloud Storage before enabling it',
    );
  });

  test('a new or changed configuration sets the provider up', () => {
    // :82-83
    expect(
      planSetCloudStorageValues(valuesInput({ configurationAfter: { bucket_name: 'bucket' } }))
        .setupProvider,
    ).toBe(true);
    expect(
      planSetCloudStorageValues(
        valuesInput({
          providerBefore: 'google',
          provider: 'google',
          configurationBefore: { bucket_name: 'old' },
          configurationAfter: { bucket_name: 'new' },
        }),
      ).setupProvider,
    ).toBe(true);
  });

  test('an unchanged configuration is not set up again', () => {
    // dict equality on the same provider values
    expect(
      planSetCloudStorageValues(
        valuesInput({
          providerBefore: 'google',
          provider: 'google',
          configurationBefore: { bucket_name: 'bucket', account_info: 'info' },
          configurationAfter: { account_info: 'info', bucket_name: 'bucket' },
        }),
      ).setupProvider,
    ).toBe(false);
  });

  test('the upload flag is cleared when no configuration remains', () => {
    // :84-85
    expect(
      planSetCloudStorageValues(valuesInput({ uploadRecordAttachments: true }))
        .clearUploadRecordAttachments,
    ).toBe(true);
    expect(
      planSetCloudStorageValues(
        valuesInput({ uploadRecordAttachments: true, configurationAfter: { bucket_name: 'b' } }),
      ).clearUploadRecordAttachments,
    ).toBe(false);
    expect(planSetCloudStorageValues(valuesInput()).clearUploadRecordAttachments).toBe(false);
  });

  test('the plan carries the byte size written before the settings save', () => {
    // :77
    expect(planSetCloudStorageValues(valuesInput({ minFileSizeMb: 1.5 })).minFileSize).toBe(
      1_500_000,
    );
  });
});

describe('selectProviderConfiguration', () => {
  const configurations = {
    azure: { account_name: 'account', container_name: 'container' },
    google: { bucket_name: 'bucket', account_info: '' },
  };

  test('no selected provider means the base module result', () => {
    // res_config_settings.py:49-55 returns {}
    expect(selectProviderConfiguration(null, configurations)).toEqual({});
    expect(selectProviderConfiguration('', configurations)).toEqual({});
  });

  test('a fully configured provider is used', () => {
    // cloud_storage_azure/models/res_config_settings.py:45-56
    expect(selectProviderConfiguration('azure', configurations)).toEqual({
      account_name: 'account',
      container_name: 'container',
    });
  });

  test('an incomplete provider configuration is empty', () => {
    // all(configuration.values()) is False for the empty account_info
    expect(selectProviderConfiguration('google', configurations)).toEqual({});
  });

  test('an unknown provider is empty', () => {
    expect(selectProviderConfiguration('aws', configurations)).toEqual({});
  });
});
