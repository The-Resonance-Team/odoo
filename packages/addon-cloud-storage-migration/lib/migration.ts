// Pure decisions of the migration cron and the parameters it reads.
// Source: odoo-old/addons/cloud_storage_migration/models/ir_attachment.py
//   _cron_migrate_local_to_cloud_storage :46-186
// The SQL query, the file upload, the cron progress commits and the
// ir.config_parameter reads/writes stay in the caller. The minimum file size
// default comes from cloud_storage:
// odoo-old/addons/cloud_storage/models/res_config_settings.py:8

import { parseModelNames } from './models';

/** cloud_storage's `DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE` (20MB). */
export const DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE = 20_000_000;

/** data/data.xml and the cron's `get_int` fallbacks: 1GB. */
export const DEFAULT_MIGRATION_MAX_FILE_SIZE = 1_000_000_000;
export const DEFAULT_MIGRATION_MAX_BATCH_FILE_SIZE = 1_000_000_000;

/** The `limit_time_real` fallback (:79). */
export const DEFAULT_MIGRATION_TIME_LIMIT = 120;

/** Attachments created less than 7 days ago are skipped (:142). */
export const ATTACHMENT_MIN_AGE_DAYS = 7;

export interface MigrationParameterValues {
  /** `cloud_storage_provider`; `get_str` reads unset as the empty string. */
  readonly cloudStorageProvider: string | null;
  /** `cloud_storage_min_file_size`, null when unset. */
  readonly minFileSize: number | null;
  /** `cloud_storage_migration_max_file_size`, null when unset. */
  readonly maxFileSize: number | null;
  /** `cloud_storage_migration_max_batch_file_size`, null when unset. */
  readonly maxBatchFileSize: number | null;
  /** `cloud_storage_migration_message_models`. */
  readonly messageModels: string | null;
  /** `cloud_storage_migration_all_models`. */
  readonly allModels: string | null;
  /** The models `self.env` knows. */
  readonly knownModels: ReadonlySet<string>;
}

export interface MigrationConfiguration {
  readonly minFileSize: number;
  readonly maxFileSize: number;
  readonly maxBatchFileSize: number;
  readonly messageModels: readonly string[];
  readonly allModels: readonly string[];
}

export type MigrationConfigurationErrorCode = 'no-provider' | 'no-model';

export type MigrationConfigurationResult =
  | { readonly ok: true; readonly configuration: MigrationConfiguration }
  | { readonly ok: false; readonly code: MigrationConfigurationErrorCode };

/**
 * `_cron_migrate_local_to_cloud_storage` (:53-67): the provider is required,
 * sizes fall back to the defaults and the model lists keep only known models;
 * at least one list must survive.
 */
export function resolveMigrationConfiguration(
  input: MigrationParameterValues,
): MigrationConfigurationResult {
  if (!input.cloudStorageProvider) {
    return { ok: false, code: 'no-provider' };
  }
  const messageModels = parseModelNames(input.messageModels, input.knownModels);
  const allModels = parseModelNames(input.allModels, input.knownModels);
  if (messageModels.length === 0 && allModels.length === 0) {
    return { ok: false, code: 'no-model' };
  }
  return {
    ok: true,
    configuration: {
      minFileSize: input.minFileSize ?? DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
      maxFileSize: input.maxFileSize ?? DEFAULT_MIGRATION_MAX_FILE_SIZE,
      maxBatchFileSize: input.maxBatchFileSize ?? DEFAULT_MIGRATION_MAX_BATCH_FILE_SIZE,
      messageModels,
      allModels,
    },
  };
}

export interface MaxAttachmentIdPlan {
  readonly maxAttachmentId: number;
  /** Whether Odoo writes the value back with `ICP.set_int` (:72). */
  readonly store: boolean;
}

/**
 * `_cron_migrate_local_to_cloud_storage` (:69-72): a configured maximum is
 * kept; otherwise the largest attachment id, or 1, is used and stored.
 */
export function resolveMaxAttachmentId(
  configured: number | null | undefined,
  largestAttachmentId: number | null | undefined,
): MaxAttachmentIdPlan {
  if (configured) {
    return { maxAttachmentId: configured, store: false };
  }
  return { maxAttachmentId: largestAttachmentId || 1, store: true };
}

export interface MigrationTimeLimitInput {
  /** `config['limit_time_real']`. */
  readonly limitTimeReal: number | null | undefined;
  /** `config['limit_time_real_cron']`. */
  readonly limitTimeRealCron: number | null | undefined;
  /** `bool(odoo.http.request)`: whether the cron runs in the HTTP server. */
  readonly inHttpRequest: boolean;
}

/**
 * `_cron_migrate_local_to_cloud_storage` (:79-91): the effective limit is
 * `limit_time_real`, 120 when unset, unless a non-HTTP worker has a positive
 * `limit_time_real_cron`. The migration budgets half of it.
 */
export function computeMigrationTimeLimit(input: MigrationTimeLimitInput): number {
  let limit = input.limitTimeReal || DEFAULT_MIGRATION_TIME_LIMIT;
  if (!input.inHttpRequest && input.limitTimeRealCron && input.limitTimeRealCron > 0) {
    limit = input.limitTimeRealCron;
  }
  return Math.floor(limit / 2);
}

export interface BatchFileInput {
  readonly maxBatchFileSize: number;
  readonly totalFileSize: number;
  readonly fileSize: number;
  readonly firstAttachment: boolean;
}

export type BatchFileDecision =
  | { readonly kind: 'process'; readonly totalFileSize: number }
  | {
      readonly kind: 'stop';
      /** Whether `commit_min_attachment_id(attachment.id)` runs before the stop. */
      readonly commitMinAttachmentId: boolean;
    };

/**
 * `_cron_migrate_local_to_cloud_storage` (:161-169): the batch stops before
 * an attachment that would reach the maximum; a first attachment already too
 * large is skipped by committing its id. A falsy maximum is unlimited.
 */
export function planBatchFile(input: BatchFileInput): BatchFileDecision {
  if (input.maxBatchFileSize && input.totalFileSize + input.fileSize >= input.maxBatchFileSize) {
    return { kind: 'stop', commitMinAttachmentId: input.firstAttachment };
  }
  return { kind: 'process', totalFileSize: input.totalFileSize + input.fileSize };
}

export interface ModelSelectionInput {
  /** `ia.res_model`; null never matches an `IN` clause. */
  readonly resModel: string | null;
  /** `mar.attachment_id IS NOT NULL`: a mail message uses the attachment. */
  readonly messageAttached: boolean;
  readonly messageModels: readonly string[];
  readonly allModels: readonly string[];
}

/**
 * The `check_model` clause (:93-98, :126): a message model counts only when a
 * mail message uses the attachment; an all-attachments model always counts.
 */
export function matchesModelSelection(input: ModelSelectionInput): boolean {
  if (input.resModel === null) {
    return false;
  }
  const message = input.messageAttached && input.messageModels.includes(input.resModel);
  return message || input.allModels.includes(input.resModel);
}

/**
 * `_cron_migrate_local_to_cloud_storage` (:142): a create date strictly older
 * than seven days. A missing date fails the SQL comparison, so it is false.
 */
export function isOlderThanMinAge(createDate: Date | null, now: Date): boolean {
  if (!createDate) {
    return false;
  }
  const cutoff = now.getTime() - ATTACHMENT_MIN_AGE_DAYS * 24 * 60 * 60 * 1000;
  return createDate.getTime() < cutoff;
}

/** Everything the cron query (:108-145) selects an attachment by. */
export interface MigrationCandidateInput extends ModelSelectionInput {
  readonly id: number;
  readonly maxAttachmentId: number;
  /** `cloud_storage_migration_min_attachment_id`, null when unset. */
  readonly lastAttachmentId: number | null;
  readonly type: string;
  readonly url: string | null;
  readonly resId: number | null;
  readonly resField: string | null;
  readonly storeFname: string | null;
  readonly unsupportedModels: readonly string[];
  readonly fileSize: number | null;
  readonly minFileSize: number;
  readonly maxFileSize: number;
  readonly createDate: Date | null;
  readonly now: Date;
  /** `documents.document` uses the attachment. */
  readonly usedByDocuments: boolean;
}

/**
 * The WHERE conditions of the cron query (:119-130), without SQL. The
 * unsupported-model list and the documents flag are registry lookups left to
 * the caller.
 */
export function isMigrationCandidate(input: MigrationCandidateInput): boolean {
  if (input.id > input.maxAttachmentId || input.id <= (input.lastAttachmentId ?? 0)) {
    return false;
  }
  if (
    input.type !== 'binary' ||
    input.url !== null ||
    input.resId === null ||
    input.resField !== null ||
    input.storeFname === null ||
    input.resModel === null
  ) {
    return false;
  }
  if (input.unsupportedModels.includes(input.resModel)) {
    return false;
  }
  if (
    input.fileSize === null ||
    input.fileSize < input.minFileSize ||
    input.fileSize > input.maxFileSize
  ) {
    return false;
  }
  if (!isOlderThanMinAge(input.createDate, input.now) || input.usedByDocuments) {
    return false;
  }
  return matchesModelSelection(input);
}
