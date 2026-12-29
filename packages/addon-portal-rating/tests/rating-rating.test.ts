import { describe, expect, test } from 'bun:test';

import {
  PUBLISHER_COMMENT_ACCESS_ERROR,
  decidePublisherAccess,
  hasPublisherComment,
  publisherAccessAllowedByEditorGroup,
  synchronizePublisherValues,
} from '../index';
import type { PublisherSyncValues } from '../index';

// Odoo 20 source: odoo-old/addons/portal_rating/models/rating_rating.py:18-58.
// portal_rating ships no Python tests for this hook; expected values are
// transcribed from the source.

describe('hasPublisherComment (rating_rating.py:53, 26)', () => {
  test('true only for a truthy publisher comment', () => {
    expect(hasPublisherComment({ publisherComment: 'Nice' })).toBe(true);
    expect(hasPublisherComment({ publisherComment: '' })).toBe(false);
    expect(hasPublisherComment({ publisherComment: null })).toBe(false);
    expect(hasPublisherComment({ publisherComment: false })).toBe(false);
    expect(hasPublisherComment({})).toBe(false);
  });
});

describe('synchronizePublisherValues (rating_rating.py:48-58)', () => {
  const ctx = { now: '2026-01-02 03:04:05', currentPartnerId: 7 };

  test('fills missing datetime and partner when a comment is set', () => {
    const result = synchronizePublisherValues(
      { publisherComment: 'Nice' } as PublisherSyncValues,
      ctx,
    );
    expect(result).toEqual({
      publisherComment: 'Nice',
      publisherDatetime: '2026-01-02 03:04:05',
      publisherId: 7,
    });
  });

  test('does not overwrite existing datetime or partner', () => {
    const values = {
      publisherComment: 'Nice',
      publisherDatetime: '2025-01-01 00:00:00',
      publisherId: 42,
    };
    expect(synchronizePublisherValues(values, ctx)).toBe(values);
  });

  test('fills only the missing field', () => {
    const result = synchronizePublisherValues(
      { publisherComment: 'Nice', publisherId: 42 } as PublisherSyncValues,
      ctx,
    );
    expect(result).toEqual({
      publisherComment: 'Nice',
      publisherId: 42,
      publisherDatetime: '2026-01-02 03:04:05',
    });
  });

  test('returns the original values when no comment is set', () => {
    const values = { publisherComment: '' };
    expect(synchronizePublisherValues(values, ctx)).toBe(values);
  });
});

describe('publisherAccessAllowedByEditorGroup (rating_rating.py:33-36)', () => {
  test('allowed only when the editor group exists and the user is a member', () => {
    expect(
      publisherAccessAllowedByEditorGroup({ editorGroupExists: true, hasEditorGroup: true }),
    ).toBe(true);
    expect(
      publisherAccessAllowedByEditorGroup({ editorGroupExists: true, hasEditorGroup: false }),
    ).toBe(false);
    expect(
      publisherAccessAllowedByEditorGroup({ editorGroupExists: false, hasEditorGroup: true }),
    ).toBe(false);
  });
});

describe('decidePublisherAccess (rating_rating.py:33-46)', () => {
  test('editor group bypasses the write check', () => {
    expect(
      decidePublisherAccess({
        editorGroupExists: true,
        hasEditorGroup: true,
        writeAccessByModel: [{ model: 'x', canWrite: false }],
      }),
    ).toEqual({ allowed: true });
  });

  test('allows when every related model is writable', () => {
    expect(
      decidePublisherAccess({
        editorGroupExists: false,
        hasEditorGroup: false,
        writeAccessByModel: [
          { model: 'sale.order', canWrite: true },
          { model: 'product.product', canWrite: true },
        ],
      }),
    ).toEqual({ allowed: true });
  });

  test('denies with the fixed message on the first unwritable model', () => {
    expect(
      decidePublisherAccess({
        editorGroupExists: false,
        hasEditorGroup: false,
        writeAccessByModel: [
          { model: 'sale.order', canWrite: true },
          { model: 'product.product', canWrite: false },
        ],
      }),
    ).toEqual({ allowed: false, message: PUBLISHER_COMMENT_ACCESS_ERROR });
  });

  test('allows when there is no related model to check', () => {
    expect(
      decidePublisherAccess({
        editorGroupExists: false,
        hasEditorGroup: false,
        writeAccessByModel: [],
      }),
    ).toEqual({ allowed: true });
  });
});
