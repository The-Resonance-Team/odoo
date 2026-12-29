import { describe, expect, test } from 'bun:test';

import {
  historyCommitIds,
  htmlFieldWriteNotification,
  isHistoryDivergent,
  keepLatestHistoryCommit,
  lastHistoryCommitId,
} from '../index';

// Ported from odoo-old/addons/html_editor/tools.py:38-86
// (commit 67611077d3ee).

const withHistory = (ids: string) => `<p data-last-history-commits="${ids}">a</p>`;

describe('history commit ids', () => {
  test('parses the embedded id list', () => {
    expect(historyCommitIds(withHistory('1,2,3'))).toEqual(['1', '2', '3']);
    expect(historyCommitIds('<p>a</p>')).toBeNull();
    expect(historyCommitIds(null)).toBeNull();
  });

  test('lastHistoryCommitId is the latest id', () => {
    expect(lastHistoryCommitId(withHistory('4,5'))).toBe('5');
    expect(lastHistoryCommitId('<p>a</p>')).toBeNull();
  });
});

describe('isHistoryDivergent', () => {
  test('false when the server history is known to the incoming value', () => {
    expect(isHistoryDivergent(withHistory('1,2'), withHistory('1,2,3'))).toBe(false);
  });

  test('true when the server latest commit is unknown', () => {
    expect(isHistoryDivergent(withHistory('4,5'), withHistory('1,2,3'))).toBe(true);
  });

  test('no divergence without an incoming or server history', () => {
    expect(isHistoryDivergent(withHistory('4,5'), '<p>a</p>')).toBe(false);
    expect(isHistoryDivergent('<p>a</p>', withHistory('1,2'))).toBe(false);
  });
});

describe('keepLatestHistoryCommit', () => {
  test('keeps only the latest id', () => {
    expect(keepLatestHistoryCommit(withHistory('1,2,3'))).toBe(withHistory('3'));
  });

  test('leaves content without history untouched', () => {
    expect(keepLatestHistoryCommit('<p>a</p>')).toBe('<p>a</p>');
  });
});

describe('htmlFieldWriteNotification', () => {
  test('builds the bus payload', () => {
    expect(htmlFieldWriteNotification('res.partner', 'description', 42, '7')).toEqual({
      model_name: 'res.partner',
      field_name: 'description',
      res_id: 42,
      notificationName: 'html_field_write',
      notificationPayload: { last_commit_id: '7' },
    });
  });
});
