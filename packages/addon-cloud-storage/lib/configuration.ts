// Pure ports of the cloud storage configuration behavior.
// Sources: odoo-old/addons/cloud_storage/models/res_config_settings.py
//   DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE :6
//   _get_cloud_storage_configuration     :49-55
//   get_values                           :65-69
//   set_values                           :71-85
// The configuration dict of a provider is built by the provider addons
// (cloud_storage_azure/models/res_config_settings.py:45-56 and
// cloud_storage_google/models/res_config_settings.py:98-107).
// Transient records, ir.config_parameter reads and writes, the provider setup
// requests and the uninstall check SQL stay in the caller.

/**
 * `DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE` (res_config_settings.py:6): the
 * minimum attachment size in bytes when none is configured.
 */
export const DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE = 20_000_000;

/**
 * A flat cloud storage configuration, as returned by
 * `_get_cloud_storage_configuration` (res_config_settings.py:49-55): the
 * provider's string values keyed by name.
 */
export type CloudStorageConfiguration = Readonly<Record<string, unknown>>;

/**
 * `bool(configuration)`: used by `_has_recording_feature`
 * (models/discuss_channel.py:9-12) and by `set_values`
 * (models/res_config_settings.py:71-85). A configuration is usable only when
 * it has at least one entry.
 */
export function hasCloudStorageConfiguration(configuration: CloudStorageConfiguration): boolean {
  return Object.keys(configuration).length > 0;
}

/**
 * `get_values` (res_config_settings.py:65-69): the configured byte size shown
 * in MB. `ICP.get_int` already resolved the parameter to an int (the fallback
 * when it is unset), then Odoo divides by one million.
 */
export function minFileSizeMegabytes(
  minFileSize: number | null | undefined,
  fallback = DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
): number {
  return (minFileSize ?? fallback) / 1_000_000;
}

/**
 * `set_values` (res_config_settings.py:77): the MB field written back as
 * bytes, truncated toward zero like Python's `int()`.
 */
export function minFileSizeBytes(megabytes: number): number {
  return Math.trunc(megabytes * 1_000_000);
}

/** The error `set_values` can raise (res_config_settings.py:80-81). */
export type SetCloudStorageValuesError = 'configure-cloud-storage';

/** The English source text of each `SetCloudStorageValuesError`; callers translate it. */
export const SET_CLOUD_STORAGE_VALUES_ERROR_MESSAGES: Readonly<
  Record<SetCloudStorageValuesError, string>
> = {
  'configure-cloud-storage': 'Please configure the Cloud Storage before enabling it',
};

/** The values and configuration states `set_values` reads (res_config_settings.py:71-85). */
export interface SetCloudStorageValuesInput {
  /** `ICP.get_str('cloud_storage_provider')` before the save. */
  readonly providerBefore: string | null | undefined;
  /** `self.cloud_storage_provider`, the provider selected in the form. */
  readonly provider: string | null | undefined;
  /** `_get_cloud_storage_configuration()` before the save. */
  readonly configurationBefore: CloudStorageConfiguration;
  /** `_get_cloud_storage_configuration()` after the fields are saved. */
  readonly configurationAfter: CloudStorageConfiguration;
  /** `self.cloud_storage_min_file_size_mb`. */
  readonly minFileSizeMb: number;
  /** `self.cloud_storage_upload_record_attachments`. */
  readonly uploadRecordAttachments: boolean;
}

/**
 * `set_values` (res_config_settings.py:71-85) as an ordered plan. Odoo runs
 * the steps in this order:
 *
 * 1. `checkUninstallable`: a truthy previous provider that differs from the
 *    new one runs `_check_cloud_storage_uninstallable` (the SQL is the
 *    caller's).
 * 2. `minFileSize`: written to `cloud_storage_min_file_size` before the
 *    settings write persists the fields.
 * 3. `error`: when set, Odoo raises a UserError and stops, so nothing after
 *    this step runs.
 * 4. `setupProvider`: the configuration is non-empty and changed.
 * 5. `clearUploadRecordAttachments`: the upload flag is dropped when no
 *    configuration remains.
 */
export interface SetCloudStorageValuesPlan {
  readonly checkUninstallable: boolean;
  readonly minFileSize: number;
  readonly error: SetCloudStorageValuesError | null;
  readonly setupProvider: boolean;
  readonly clearUploadRecordAttachments: boolean;
}

export function planSetCloudStorageValues(
  input: SetCloudStorageValuesInput,
): SetCloudStorageValuesPlan {
  const hasConfiguration = hasCloudStorageConfiguration(input.configurationAfter);
  const error: SetCloudStorageValuesError | null =
    !hasConfiguration && input.provider ? 'configure-cloud-storage' : null;
  return {
    checkUninstallable: Boolean(input.providerBefore) && input.provider !== input.providerBefore,
    minFileSize: minFileSizeBytes(input.minFileSizeMb),
    error,
    setupProvider:
      error === null &&
      hasConfiguration &&
      !sameConfiguration(input.configurationAfter, input.configurationBefore),
    clearUploadRecordAttachments:
      error === null && input.uploadRecordAttachments && !hasConfiguration,
  };
}

/**
 * The provider dispatch of `_get_cloud_storage_configuration`
 * (res_config_settings.py:49-55) shared with its overrides: the base module
 * returns `{}`, and each provider returns its own values only when every
 * value is configured (cloud_storage_azure/models/res_config_settings.py:45-56,
 * cloud_storage_google/models/res_config_settings.py:98-107).
 */
export function selectProviderConfiguration(
  provider: string | null | undefined,
  providerConfigurations: Readonly<Record<string, CloudStorageConfiguration>>,
): CloudStorageConfiguration {
  const configuration = (provider ? providerConfigurations[provider] : undefined) ?? {};
  return Object.values(configuration).every(Boolean) ? configuration : {};
}

/** `cloud_storage_configuration != cloud_storage_configuration_before` for flat dicts. */
function sameConfiguration(
  left: CloudStorageConfiguration,
  right: CloudStorageConfiguration,
): boolean {
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => key in right && left[key] === right[key])
  );
}
