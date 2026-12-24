// Pure port of forum.post._get_related_posts.
// Source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):1017-1059. The SQL query is the caller's; the ranking below
// reproduces its Jaccard similarity and ORDER BY similarity DESC,
// last_activity_date DESC LIMIT n.

export interface RelatedPostCandidate {
  readonly id: number;
  readonly tagIds: readonly number[];
  readonly lastActivityDate: Date;
}

/** |A ∩ B| / (|A| + |B| - |A ∩ B|), 1 for identical sets. */
export function jaccardSimilarity(left: readonly number[], right: readonly number[]): number {
  if (!left.length || !right.length) {
    return 0;
  }
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  let intersection = 0;
  for (const id of rightSet) {
    if (leftSet.has(id)) {
      intersection += 1;
    }
  }
  return intersection / (leftSet.size + rightSet.size - intersection);
}

/**
 * `_get_related_posts` (:1017-1059): posts sharing at least one tag, ranked
 * by tag Jaccard similarity then most recent activity. A post without tags has
 * no related posts.
 */
export function getRelatedPostIds(
  currentPostId: number,
  currentTagIds: readonly number[],
  candidates: readonly RelatedPostCandidate[],
  limit = 5,
): number[] {
  if (!currentTagIds.length) {
    return [];
  }
  const currentTags = new Set(currentTagIds);
  return candidates
    .filter(
      (candidate) =>
        candidate.id !== currentPostId && candidate.tagIds.some((tagId) => currentTags.has(tagId)),
    )
    .map((candidate) => ({
      id: candidate.id,
      similarity: jaccardSimilarity(currentTagIds, candidate.tagIds),
      lastActivityDate: candidate.lastActivityDate,
    }))
    .sort(
      (left, right) =>
        right.similarity - left.similarity ||
        right.lastActivityDate.getTime() - left.lastActivityDate.getTime(),
    )
    .slice(0, limit)
    .map((ranked) => ranked.id);
}
