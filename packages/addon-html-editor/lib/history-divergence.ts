// Pure port of the history divergence decisions in tools.py.
// Source: odoo-old/addons/html_editor/tools.py:15-86 (commit 67611077d3ee).
// The record, the bus and translations stay with the caller.

export const DIVERGING_HISTORY_REGEX = /data-last-history-commits="([0-9,]+)"/;

/** The history commit ids embedded in an html value, or null. */
export function historyCommitIds(html: string | null | undefined): string[] | null {
  const match = (html ?? '').match(DIVERGING_HISTORY_REGEX);
  return match ? match[1].split(',') : null;
}

/** The last (latest) history commit id embedded in an html value. */
export function lastHistoryCommitId(html: string | null | undefined): string | null {
  const ids = historyCommitIds(html);
  return ids ? ids[ids.length - 1] : null;
}

/**
 * True when the stored value already has a history whose latest commit is
 * unknown to the incoming value: the document was saved from a diverging
 * history and the write must be rejected.
 */
export function isHistoryDivergent(
  serverHtml: string | null | undefined,
  incomingHtml: string | null | undefined,
): boolean {
  const incomingIds = historyCommitIds(incomingHtml);
  if (!incomingIds) {
    return false;
  }
  const serverLastId = lastHistoryCommitId(serverHtml);
  if (!serverLastId) {
    return false;
  }
  return !incomingIds.includes(serverLastId);
}

export interface HtmlFieldWriteNotification {
  model_name: string;
  field_name: string;
  res_id: number;
  notificationName: 'html_field_write';
  notificationPayload: { last_commit_id: string | null };
}

/** The payload sent on the editor collaboration channel after a write. */
export function htmlFieldWriteNotification(
  modelName: string,
  fieldName: string,
  resId: number,
  lastCommitId: string | null,
): HtmlFieldWriteNotification {
  return {
    model_name: modelName,
    field_name: fieldName,
    res_id: resId,
    notificationName: 'html_field_write',
    notificationPayload: { last_commit_id: lastCommitId },
  };
}

/** Keep only the latest history commit id in the saved html. */
export function keepLatestHistoryCommit(incomingHtml: string): string {
  const match = incomingHtml.match(DIVERGING_HISTORY_REGEX);
  if (!match) {
    return incomingHtml;
  }
  const ids = match[1].split(',');
  const lastId = ids[ids.length - 1];
  const start = (match.index ?? 0) + match[0].indexOf(match[1]);
  return incomingHtml.slice(0, start) + lastId + incomingHtml.slice(start + match[1].length);
}
