// website.visitor blog statistics.
// Source: odoo-old/addons/website_blog/models/website_visitor.py :14-27
// (pinned 20.0 checkout, commit 67611077d3ee).

export interface VisitorBlogStatistics {
  readonly blogPostIds: readonly number[];
  readonly count: number;
}

export interface VisitorStatisticsData {
  readonly ids: readonly number[];
  readonly count: number;
}

/**
 * `_compute_blog_post_statistics` (:21-27): the mapped statistics of each
 * visitor, both the many2many and its count. `_get_visitor_statistics` is the
 * caller's ORM read.
 */
export function computeBlogPostStatistics(
  mappedData:
    | ReadonlyMap<number, VisitorStatisticsData>
    | Readonly<Record<number, VisitorStatisticsData>>,
  visitorIds: readonly number[],
): Map<number, VisitorBlogStatistics> {
  const data =
    mappedData instanceof Map
      ? mappedData
      : new Map(Object.entries(mappedData).map(([id, entry]) => [Number(id), entry]));
  const result = new Map<number, VisitorBlogStatistics>();
  for (const id of visitorIds) {
    const entry = data.get(id) ?? { ids: [], count: 0 };
    result.set(id, { blogPostIds: [...entry.ids], count: entry.count });
  }
  return result;
}
