// Pure ports of the cloud storage session and feature decisions.
// Sources: odoo-old/addons/cloud_storage/models
//   ir_http.py session_info                    :10-16
//   discuss_channel.py _has_recording_feature  :9-12
// The ir.config_parameter reads and the JSON session payload stay in the
// caller; the attachment model list is computed by
// collectUnsupportedAttachmentModels.

import {
  DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
  hasCloudStorageConfiguration,
  type CloudStorageConfiguration,
} from './configuration';

/** The session keys added by `session_info` (ir_http.py:14-15). */
export interface CloudStorageSessionInfo {
  readonly cloud_storage_min_file_size: number;
  readonly cloud_storage_unsupported_models: readonly string[];
}

/**
 * `session_info` (ir_http.py:10-16): the two cloud storage keys are added
 * only when a provider is configured and record attachments are uploaded.
 * The minimum size falls back to the 20MB default when the parameter is
 * unset, and `0` is a configured value. Returns `null` when nothing is added.
 */
export function computeCloudStorageSessionInfo(input: {
  readonly provider: string | null | undefined;
  readonly uploadRecordAttachments: boolean;
  readonly minFileSize: number | null | undefined;
  readonly unsupportedModels: readonly string[];
  readonly defaultMinFileSize?: number;
}): CloudStorageSessionInfo | null {
  if (!input.provider || !input.uploadRecordAttachments) {
    return null;
  }
  return {
    cloud_storage_min_file_size:
      input.minFileSize ?? input.defaultMinFileSize ?? DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
    cloud_storage_unsupported_models: input.unsupportedModels,
  };
}

/**
 * `_has_recording_feature` (discuss_channel.py:9-12): recordings are
 * available when the super implementation allows them or when a cloud
 * storage configuration exists.
 */
export function hasRecordingFeature(
  superValue: boolean,
  configuration: CloudStorageConfiguration,
): boolean {
  return superValue || hasCloudStorageConfiguration(configuration);
}
