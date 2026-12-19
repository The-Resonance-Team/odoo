// Pure ports of the website_slides extension of res.partner.
// Source: odoo-old/addons/website_slides/models/res_partner.py.
// The read_group searches and the action lookup are ORM plumbing; the value
// grouping and the descendant counter are ported.

import type { MemberStatus } from './channel-access';
import type { Domain } from './domain';

/**
 * `_compute_slide_channel_values` (res_partner.py:30-43): a partner's courses
 * are the non-invited memberships, and the completed courses are the ones with
 * the completed status.
 */
export function partnerChannelValues(
  channelIdsByStatus: Partial<Record<MemberStatus, readonly bigint[]>>,
): {
  readonly slideChannelIds: readonly bigint[];
  readonly slideChannelCompletedIds: readonly bigint[];
} {
  return {
    slideChannelIds: [
      ...(channelIdsByStatus.joined ?? []),
      ...(channelIdsByStatus.ongoing ?? []),
      ...(channelIdsByStatus.completed ?? []),
    ],
    slideChannelCompletedIds: channelIdsByStatus.completed ?? [],
  };
}

/**
 * `_compute_slide_channel_company_count` (res_partner.py:60-84): each
 * non-invited enrollment count is added to the partner and to every ancestor
 * that is part of the computed set, so a company counts its descendants'
 * courses.
 */
export function companyCourseCounts(values: {
  readonly partners: readonly { readonly id: bigint; readonly parentId: bigint | null }[];
  readonly enrollmentCounts: readonly { readonly partnerId: bigint; readonly count: number }[];
}): Map<bigint, number> {
  const parentById = new Map(values.partners.map((partner) => [partner.id, partner.parentId]));
  const selfIds = new Set(values.partners.map((partner) => partner.id));
  const counts = new Map<bigint, number>(values.partners.map((partner) => [partner.id, 0]));
  for (const enrollment of values.enrollmentCounts) {
    let partnerId: bigint | null = enrollment.partnerId;
    while (partnerId !== null) {
      if (selfIds.has(partnerId)) {
        counts.set(partnerId, (counts.get(partnerId) ?? 0) + enrollment.count);
      }
      partnerId = parentById.get(partnerId) ?? null;
    }
  }
  return counts;
}

/**
 * `_search_slide_channel_ids` / `_search_slide_channel_completed_ids`
 * (res_partner.py:45-57): the partner is restricted to the ones returned by
 * the membership search (channel matches, and completed for the completed
 * variant). That inner search is the caller's; this is the outer domain.
 */
export function partnerCoursesSearchDomain(partnerIds: readonly bigint[]): Domain {
  return [['id', 'in', partnerIds]];
}

/**
 * `action_view_courses` (res_partner.py:86-95): the action domain shows the
 * non-invited memberships of the partner and all its descendants.
 */
export function partnerCoursesActionDomain(partnerIds: readonly bigint[]): Domain {
  return [
    ['member_status', '!=', 'invited'],
    ['partner_id', 'child_of', partnerIds],
  ];
}
