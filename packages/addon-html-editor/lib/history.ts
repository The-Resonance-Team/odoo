// Pure port of the HTML field history decisions.
// Source: odoo-old/addons/html_editor/models/html_field_history_mixin.py
// (commit 67611077d3ee). The ORM model, JSON columns and write hooks are not
// ported; these helpers take plain history values.

import { applyPatch, generateComparison, generatePatch } from './diff-patch';
import { generateUnifiedDiff } from './unified-diff';

export const DEFAULT_HISTORY_SIZE_LIMIT = 300;

export interface HtmlFieldRevision {
  revision_id: number;
  patch: string;
  create_date?: string;
  create_uid?: number;
  create_user_name?: string;
  [key: string]: unknown;
}

export type HtmlFieldHistory = Record<string, HtmlFieldRevision[]>;

export type HtmlFieldRevisionMetadata = Omit<HtmlFieldRevision, 'patch'>;

export interface RevisionInfo {
  createDate: string;
  createUid: number;
  createUserName: string;
}

export interface FieldEditResult {
  changed: boolean;
  revisions: HtmlFieldRevision[];
}

/** `_compute_metadata`: revisions without their patch, per field. */
export function computeHistoryMetadata(
  history: HtmlFieldHistory | null | undefined,
): Record<string, HtmlFieldRevisionMetadata[]> | null {
  if (!history) {
    return null;
  }
  const metadata: Record<string, HtmlFieldRevisionMetadata[]> = {};
  for (const [fieldName, revisions] of Object.entries(history)) {
    metadata[fieldName] = revisions.map((revision) => {
      const { patch: _patch, ...rest } = revision;
      return rest;
    });
  }
  return metadata;
}

/** The revision id of the next recorded revision (1 for an empty history). */
export function nextRevisionId(revisions: readonly HtmlFieldRevision[]): number {
  return revisions.length ? revisions[0].revision_id + 1 : 1;
}

/** Insert a revision at the top of the history and cap its size. */
export function insertRevision(
  revisions: readonly HtmlFieldRevision[],
  revision: HtmlFieldRevision,
  limit = DEFAULT_HISTORY_SIZE_LIMIT,
): HtmlFieldRevision[] {
  return [revision, ...revisions].slice(0, limit);
}

/** Build the revision recorded by `write` when a versioned field changed. */
export function buildRevision(
  revisions: readonly HtmlFieldRevision[],
  patch: string,
  info: RevisionInfo,
): HtmlFieldRevision {
  return {
    patch,
    revision_id: nextRevisionId(revisions),
    create_date: info.createDate,
    create_uid: info.createUid,
    create_user_name: info.createUserName,
  };
}

/**
 * The pure part of `write`: an unchanged value records nothing, a changed
 * one records the reverse patch and keeps the newest `limit` revisions.
 */
export function recordFieldEdit(
  history: HtmlFieldHistory,
  fieldName: string,
  newContent: string,
  oldContent: string,
  info: RevisionInfo,
  limit = DEFAULT_HISTORY_SIZE_LIMIT,
): FieldEditResult {
  const revisions = history[fieldName] ?? [];
  if (newContent === oldContent) {
    return { changed: false, revisions };
  }
  const revision = buildRevision(revisions, generatePatch(newContent, oldContent), info);
  return { changed: true, revisions: insertRevision(revisions, revision, limit) };
}

/**
 * `html_field_history_get_content_at_revision`: apply every revision at or
 * after the requested id, newest first, to restore the content.
 */
export function contentAtRevision(
  content: string,
  revisions: readonly HtmlFieldRevision[],
  revisionId: number,
): string {
  let restored = content;
  for (const revision of revisions) {
    if (revision.revision_id >= revisionId) {
      restored = applyPatch(restored, revision.patch);
    }
  }
  return restored;
}

/** `html_field_history_get_comparison_at_revision`. */
export function comparisonAtRevision(
  currentContent: string,
  revisions: readonly HtmlFieldRevision[],
  revisionId: number,
): string {
  return generateComparison(
    contentAtRevision(currentContent, revisions, revisionId),
    currentContent,
  );
}

/** `html_field_history_get_unified_diff_at_revision`. */
export function unifiedDiffAtRevision(
  currentContent: string,
  revisions: readonly HtmlFieldRevision[],
  revisionId: number,
): string {
  return generateUnifiedDiff(
    currentContent,
    contentAtRevision(currentContent, revisions, revisionId),
  );
}
