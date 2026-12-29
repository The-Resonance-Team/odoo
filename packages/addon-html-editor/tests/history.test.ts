import { describe, expect, test } from 'bun:test';

import {
  buildRevision,
  comparisonAtRevision,
  computeHistoryMetadata,
  contentAtRevision,
  generatePatch,
  insertRevision,
  nextRevisionId,
  recordFieldEdit,
  unifiedDiffAtRevision,
} from '../index';

// Ported from odoo-old/addons/html_editor/models/html_field_history_mixin.py
// and tests/test_diff_utils.py (commit 67611077d3ee).

const info = { createDate: '2026-01-01T00:00:00', createUid: 7, createUserName: 'Admin' };

describe('computeHistoryMetadata', () => {
  test('drops the patch from every revision', () => {
    expect(
      computeHistoryMetadata({
        body: [{ revision_id: 2, patch: '-@1', create_date: 'd', create_uid: 1 }],
      }),
    ).toEqual({ body: [{ revision_id: 2, create_date: 'd', create_uid: 1 }] });
  });

  test('a falsy history has no metadata', () => {
    expect(computeHistoryMetadata(null)).toBeNull();
    expect(computeHistoryMetadata(undefined)).toBeNull();
  });
});

describe('revision bookkeeping', () => {
  test('nextRevisionId starts at 1 and increments the newest revision', () => {
    expect(nextRevisionId([])).toBe(1);
    expect(nextRevisionId([{ revision_id: 5, patch: '' }])).toBe(6);
  });

  test('insertRevision prepends and caps the history', () => {
    const revisions = [
      { revision_id: 3, patch: 'c' },
      { revision_id: 2, patch: 'b' },
    ];
    const inserted = insertRevision(revisions, { revision_id: 4, patch: 'd' }, 3);
    expect(inserted.map((revision) => revision.revision_id)).toEqual([4, 3, 2]);
  });

  test('buildRevision carries the info and the next id', () => {
    expect(buildRevision([{ revision_id: 2, patch: '' }], 'R@1:x', info)).toEqual({
      patch: 'R@1:x',
      revision_id: 3,
      create_date: info.createDate,
      create_uid: info.createUid,
      create_user_name: info.createUserName,
    });
  });

  test('recordFieldEdit ignores an unchanged value', () => {
    const history = { body: [{ revision_id: 1, patch: 'p' }] };
    const result = recordFieldEdit(history, 'body', '<p>a</p>', '<p>a</p>', info);
    expect(result.changed).toBe(false);
    expect(result.revisions).toEqual(history.body);
  });

  test('recordFieldEdit records the reverse patch of a change', () => {
    const result = recordFieldEdit({}, 'body', '<p>b</p>', '<p>a</p>', info, 10);
    expect(result.changed).toBe(true);
    expect(result.revisions).toHaveLength(1);
    expect(result.revisions[0].revision_id).toBe(1);
    expect(result.revisions[0].patch).toBe(generatePatch('<p>b</p>', '<p>a</p>'));
  });
});

describe('contentAtRevision', () => {
  const contents = [
    '<p>foo</p><p>bar</p>',
    '<p>foo</p>',
    '<p>f<b>u</b>i</p><p>baz</p>',
    '<p>fi</p><p>boz</p>',
    '<div><h1>something</h1><p>completely different</p></div>',
    '<p>foo</p><p>boz</p><p>buz</p>',
    '<p>buz</p>',
  ];
  // Newest revision first, as stored by the mixin.
  const revisions: { revision_id: number; patch: string }[] = [];
  for (let index = contents.length - 1; index > 0; index -= 1) {
    revisions.push({
      revision_id: index,
      patch: generatePatch(contents[index], contents[index - 1]),
    });
  }

  test('restores the oldest content from the newest', () => {
    expect(contentAtRevision(contents[contents.length - 1], revisions, 1)).toBe(contents[0]);
  });

  test('restores content at an intermediate revision', () => {
    expect(contentAtRevision(contents[contents.length - 1], revisions, 3)).toBe(contents[2]);
  });

  test('comparisonAtRevision flags the changes', () => {
    const comparison = comparisonAtRevision(contents[contents.length - 1], revisions, 1);
    expect(comparison).toContain('<added>');
    expect(comparison).toContain('<removed>');
  });

  test('unifiedDiffAtRevision reports old and new', () => {
    const diff = unifiedDiffAtRevision(contents[contents.length - 1], revisions, 1);
    expect(diff).toContain('--- old');
    expect(diff).toContain('+++ new');
  });
});
