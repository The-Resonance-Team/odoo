import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
  DEFAULT_MIGRATION_MAX_BATCH_FILE_SIZE,
  DEFAULT_MIGRATION_MAX_FILE_SIZE,
  DEFAULT_MIGRATION_TIME_LIMIT,
  type MigrationParameterValues,
  computeMigrationTimeLimit,
  planBatchFile,
  resolveMaxAttachmentId,
  resolveMigrationConfiguration,
} from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage_migration/models/ir_attachment.py
//   _cron_migrate_local_to_cloud_storage :46-186
// Defaults: data/data.xml and odoo-old/addons/cloud_storage/models/res_config_settings.py:8

const KNOWN = new Set(['res.partner', 'res.users']);

describe('resolveMigrationConfiguration', () => {
  const base: MigrationParameterValues = {
    cloudStorageProvider: 's3',
    minFileSize: null,
    maxFileSize: null,
    maxBatchFileSize: null,
    messageModels: 'res.partner',
    allModels: '',
    knownModels: KNOWN,
  };

  test('a missing provider is an error', () => {
    expect(resolveMigrationConfiguration({ ...base, cloudStorageProvider: null })).toEqual({
      ok: false,
      code: 'no-provider',
    });
  });

  test('sizes fall back to the documented defaults', () => {
    const result = resolveMigrationConfiguration(base);
    expect(result.ok && result.configuration).toMatchObject({
      minFileSize: DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE,
      maxFileSize: DEFAULT_MIGRATION_MAX_FILE_SIZE,
      maxBatchFileSize: DEFAULT_MIGRATION_MAX_BATCH_FILE_SIZE,
    });
    expect(DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE).toBe(20_000_000);
    expect(DEFAULT_MIGRATION_MAX_FILE_SIZE).toBe(1_000_000_000);
    expect(DEFAULT_MIGRATION_MAX_BATCH_FILE_SIZE).toBe(1_000_000_000);
    expect(DEFAULT_MIGRATION_TIME_LIMIT).toBe(120);
  });

  test('configured sizes win', () => {
    const result = resolveMigrationConfiguration({
      ...base,
      minFileSize: 1,
      maxFileSize: 2,
      maxBatchFileSize: 3,
    });
    expect(result.ok && result.configuration).toMatchObject({
      minFileSize: 1,
      maxFileSize: 2,
      maxBatchFileSize: 3,
    });
  });

  test('model lists are trimmed and filtered to known models', () => {
    const result = resolveMigrationConfiguration({
      ...base,
      messageModels: 'res.partner, res.users, unknown',
      allModels: ' res.partner ',
    });
    expect(result.ok && result.configuration.messageModels).toEqual(['res.partner', 'res.users']);
    expect(result.ok && result.configuration.allModels).toEqual(['res.partner']);
  });

  test('no known model in either list is an error', () => {
    expect(
      resolveMigrationConfiguration({ ...base, messageModels: 'unknown', allModels: '' }),
    ).toEqual({ ok: false, code: 'no-model' });
  });

  test('one surviving list is enough', () => {
    const onlyAll = resolveMigrationConfiguration({
      ...base,
      messageModels: '',
      allModels: 'res.users',
    });
    expect(onlyAll.ok && onlyAll.configuration.allModels).toEqual(['res.users']);
  });
});

describe('resolveMaxAttachmentId', () => {
  test('a configured maximum is kept and not stored', () => {
    expect(resolveMaxAttachmentId(42, 10)).toEqual({ maxAttachmentId: 42, store: false });
  });

  test('an unset maximum uses the largest attachment id and is stored', () => {
    expect(resolveMaxAttachmentId(0, 10)).toEqual({ maxAttachmentId: 10, store: true });
    expect(resolveMaxAttachmentId(null, null)).toEqual({ maxAttachmentId: 1, store: true });
  });
});

describe('computeMigrationTimeLimit', () => {
  test('defaults to half of 120 seconds', () => {
    expect(
      computeMigrationTimeLimit({
        limitTimeReal: null,
        limitTimeRealCron: null,
        inHttpRequest: true,
      }),
    ).toBe(60);
  });

  test('halves the configured http limit', () => {
    expect(
      computeMigrationTimeLimit({
        limitTimeReal: 200,
        limitTimeRealCron: 300,
        inHttpRequest: true,
      }),
    ).toBe(100);
  });

  test('a cron worker uses a positive limit_time_real_cron', () => {
    expect(
      computeMigrationTimeLimit({
        limitTimeReal: 200,
        limitTimeRealCron: 300,
        inHttpRequest: false,
      }),
    ).toBe(150);
  });

  test('a zero or unset cron limit keeps the http limit', () => {
    expect(
      computeMigrationTimeLimit({ limitTimeReal: 200, limitTimeRealCron: 0, inHttpRequest: false }),
    ).toBe(100);
    expect(
      computeMigrationTimeLimit({
        limitTimeReal: null,
        limitTimeRealCron: -5,
        inHttpRequest: false,
      }),
    ).toBe(60);
  });
});

describe('planBatchFile', () => {
  test('an unset maximum is unlimited', () => {
    expect(
      planBatchFile({
        maxBatchFileSize: 0,
        totalFileSize: 999,
        fileSize: 999,
        firstAttachment: false,
      }),
    ).toEqual({ kind: 'process', totalFileSize: 1998 });
  });

  test('a file below the maximum is processed and added to the total', () => {
    expect(
      planBatchFile({
        maxBatchFileSize: 100,
        totalFileSize: 10,
        fileSize: 10,
        firstAttachment: false,
      }),
    ).toEqual({ kind: 'process', totalFileSize: 20 });
  });

  test('reaching the maximum stops without committing a later attachment', () => {
    expect(
      planBatchFile({
        maxBatchFileSize: 100,
        totalFileSize: 90,
        fileSize: 10,
        firstAttachment: false,
      }),
    ).toEqual({ kind: 'stop', commitMinAttachmentId: false });
  });

  test('a first attachment too large is skipped by committing its id', () => {
    expect(
      planBatchFile({
        maxBatchFileSize: 100,
        totalFileSize: 0,
        fileSize: 100,
        firstAttachment: true,
      }),
    ).toEqual({ kind: 'stop', commitMinAttachmentId: true });
  });

  test('a first attachment below the maximum is processed', () => {
    expect(
      planBatchFile({
        maxBatchFileSize: 100,
        totalFileSize: 0,
        fileSize: 99,
        firstAttachment: true,
      }),
    ).toEqual({ kind: 'process', totalFileSize: 99 });
  });
});
