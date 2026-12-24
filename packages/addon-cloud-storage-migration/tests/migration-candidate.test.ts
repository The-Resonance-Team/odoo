import { describe, expect, test } from 'bun:test';

import {
  ATTACHMENT_MIN_AGE_DAYS,
  type MigrationCandidateInput,
  isMigrationCandidate,
  isOlderThanMinAge,
  matchesModelSelection,
} from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage_migration/models/ir_attachment.py
//   _cron_migrate_local_to_cloud_storage :46-186
//   model clause :93-98, :126; candidate query :107-145; seven-day cutoff :142

const DAY = 24 * 60 * 60 * 1000;

describe('matchesModelSelection', () => {
  const base = {
    resModel: 'res.partner',
    messageAttached: true,
    messageModels: ['res.partner'],
    allModels: [] as string[],
  };

  test('a message model counts only when a mail message uses the attachment', () => {
    expect(matchesModelSelection(base)).toBe(true);
    expect(matchesModelSelection({ ...base, messageAttached: false })).toBe(false);
  });

  test('an all-attachments model counts without a message', () => {
    expect(
      matchesModelSelection({
        resModel: 'res.partner',
        messageAttached: false,
        messageModels: [],
        allModels: ['res.partner'],
      }),
    ).toBe(true);
  });

  test('a model in neither list does not count', () => {
    expect(matchesModelSelection({ ...base, resModel: 'res.users' })).toBe(false);
  });
});

describe('isOlderThanMinAge', () => {
  const now = new Date('2026-12-24T12:00:00Z');

  test('an attachment older than seven days is a candidate', () => {
    expect(ATTACHMENT_MIN_AGE_DAYS).toBe(7);
    expect(isOlderThanMinAge(new Date(now.getTime() - 8 * DAY), now)).toBe(true);
  });

  test('exactly seven days is not strictly older', () => {
    expect(isOlderThanMinAge(new Date(now.getTime() - ATTACHMENT_MIN_AGE_DAYS * DAY), now)).toBe(
      false,
    );
  });

  test('a recent or missing date is not a candidate', () => {
    expect(isOlderThanMinAge(new Date(now.getTime() - DAY), now)).toBe(false);
    expect(isOlderThanMinAge(null, now)).toBe(false);
  });
});

describe('isMigrationCandidate', () => {
  const now = new Date('2026-12-24T12:00:00Z');
  const base: MigrationCandidateInput = {
    id: 5,
    maxAttachmentId: 10,
    lastAttachmentId: 0,
    type: 'binary',
    url: null,
    resId: 7,
    resField: null,
    storeFname: 'ab/cdef',
    resModel: 'res.partner',
    unsupportedModels: [],
    fileSize: 1000,
    minFileSize: 0,
    maxFileSize: 2000,
    createDate: new Date('2026-12-01T00:00:00Z'),
    now,
    usedByDocuments: false,
    messageAttached: true,
    messageModels: ['res.partner'],
    allModels: [],
  };

  test('a matching attachment is a candidate', () => {
    expect(isMigrationCandidate(base)).toBe(true);
  });

  test('the id must be inside (last, max]', () => {
    expect(isMigrationCandidate({ ...base, id: 11 })).toBe(false);
    expect(isMigrationCandidate({ ...base, id: 5, lastAttachmentId: 5 })).toBe(false);
    expect(isMigrationCandidate({ ...base, id: 6, lastAttachmentId: 5 })).toBe(true);
  });

  test('only stored binary attachments without url or res_field qualify', () => {
    for (const overrides of [
      { type: 'url' },
      { url: 'https://example.com/a.png' },
      { resId: null },
      { resField: 'image_1920' },
      { storeFname: null },
      { resModel: null },
    ] satisfies Partial<MigrationCandidateInput>[]) {
      expect(isMigrationCandidate({ ...base, ...overrides })).toBe(false);
    }
  });

  test('unsupported models are excluded', () => {
    expect(isMigrationCandidate({ ...base, unsupportedModels: ['res.partner'] })).toBe(false);
  });

  test('the file size must be inside the range', () => {
    expect(isMigrationCandidate({ ...base, fileSize: 2001 })).toBe(false);
    expect(isMigrationCandidate({ ...base, fileSize: -1 })).toBe(false);
    expect(isMigrationCandidate({ ...base, fileSize: null })).toBe(false);
    expect(isMigrationCandidate({ ...base, fileSize: 2000, maxFileSize: 2000 })).toBe(true);
  });

  test('recent attachments and documents-managed attachments are excluded', () => {
    expect(isMigrationCandidate({ ...base, createDate: new Date(now.getTime() - DAY) })).toBe(
      false,
    );
    expect(isMigrationCandidate({ ...base, createDate: null })).toBe(false);
    expect(isMigrationCandidate({ ...base, usedByDocuments: true })).toBe(false);
  });

  test('the model selection applies', () => {
    expect(isMigrationCandidate({ ...base, messageAttached: false })).toBe(false);
    expect(isMigrationCandidate({ ...base, messageModels: [], allModels: ['res.partner'] })).toBe(
      true,
    );
  });
});
