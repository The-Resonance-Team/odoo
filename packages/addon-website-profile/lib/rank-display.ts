// Pure ports of the website_profile rank and karma display decisions.
// Source: odoo-old/addons/website_profile/views/website_profile.xml (pinned
// 67611077d3ee):
// - edit button / not verified :104,115,117
// - next rank progress card    :213-262
// - karma gain badges          :490-493,515-523
// - top3 rank medal            :486
// The view is QWeb, so expected values come from the template expressions.

/**
 * The progress circle of profile_next_rank_card
 * (views/website_profile.xml:216-230): int(100*(karma - rank_min)/(next_min -
 * rank_min)) when both ranks exist and the span is positive; 0 when the span
 * is not positive; 100 when only the current rank exists; 0 otherwise.
 * Python int() truncates toward zero, hence Math.trunc.
 */
export function computeRankProgress(input: {
  readonly karma: number;
  readonly rankKarmaMin?: number | null;
  readonly nextRankKarmaMin?: number | null;
}): number {
  const { karma, rankKarmaMin, nextRankKarmaMin } = input;
  if (nextRankKarmaMin != null && rankKarmaMin != null) {
    const span = nextRankKarmaMin - rankKarmaMin;
    if (span > 0) {
      const progress = Math.trunc((100 * (karma - rankKarmaMin)) / span);
      // Python int() returns 0, never the JavaScript -0.
      return progress === 0 ? 0 : progress;
    }
    return 0;
  }
  if (rankKarmaMin != null) {
    return 100;
  }
  return 0;
}

/**
 * The xp value of profile_next_rank_card (views/website_profile.xml:251):
 * next_rank.karma_min - karma when a next rank exists, else karma.
 */
export function computeKarmaToNextRank(input: {
  readonly karma: number;
  readonly nextRankKarmaMin?: number | null;
}): number {
  return input.nextRankKarmaMin != null ? input.nextRankKarmaMin - input.karma : input.karma;
}

/**
 * The karma gain badge class (views/website_profile.xml:491,516):
 * text-bg-success for a positive gain, text-bg-warning otherwise. The badge
 * itself is only rendered when the gain is truthy.
 */
export function karmaGainBadgeClass(gain: number): 'text-bg-success' | 'text-bg-warning' {
  return gain > 0 ? 'text-bg-success' : 'text-bg-warning';
}

/**
 * The karma gain badge text (views/website_profile.xml:492,517): a '+ '
 * prefix only for a positive gain, then the value and ' XP'.
 */
export function karmaGainLabel(gain: number): string {
  return `${gain > 0 ? '+ ' : ''}${gain} XP`;
}

/**
 * The gain period caption (views/website_profile.xml:520-522): 'this week',
 * 'this month', or 'All time ' for anything else (the template has a trailing
 * space, kept here).
 */
export function karmaGainPeriodLabel(groupBy?: string | null): string {
  if (groupBy === 'week') {
    return 'this week';
  }
  if (groupBy === 'month') {
    return 'this month';
  }
  return 'All time ';
}

/**
 * The "(not verified)" marker (views/website_profile.xml:115) is shown when
 * karma is exactly 0, so any non-zero karma (including negative) is verified.
 */
export function isProfileVerified(karma: number): boolean {
  return karma !== 0;
}

/** The top3 rank medal path (views/website_profile.xml:486), 0-based index. */
export function rankMedalImagePath(userIndex: number): string {
  return `/website_profile/static/src/img/rank_${userIndex + 1}.svg`;
}
