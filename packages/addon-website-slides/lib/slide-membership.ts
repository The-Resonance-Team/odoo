// Pure ports of the per-user and per-slide computes of Odoo 20
// website_slides' slide.slide. Source: odoo-old/addons/website_slides/
// models/slide_slide.py. The slide.slide.partner searches and writes are ORM
// plumbing; the decisions and aggregates are ported.

/** A slide.slide.partner row, the decorated membership of one partner. */
export interface SlidePartnerRow {
  readonly slideId: bigint;
  readonly partnerId: bigint;
  readonly vote: number;
  readonly completed: boolean;
}

/**
 * `_action_vote` decision (slide_slide.py:825-850): voting the same direction
 * again removes the vote, the other direction switches it.
 */
export function nextVote(currentVote: number, upvote: boolean): number {
  if (upvote) return currentVote === 1 ? 0 : 1;
  return currentVote === -1 ? 0 : -1;
}

/**
 * `_action_vote` plan (slide_slide.py:825-850): existing memberships get
 * their toggled vote, slides without one get a new membership with the vote.
 */
export function planVotes(values: {
  readonly slideIds: readonly bigint[];
  readonly slidePartners: readonly SlidePartnerRow[];
  readonly upvote: boolean;
}): {
  readonly updates: { slideId: bigint; vote: number }[];
  readonly creates: { slideId: bigint; vote: number }[];
} {
  const updates = values.slidePartners.map((partner) => ({
    slideId: partner.slideId,
    vote: nextVote(partner.vote, values.upvote),
  }));
  const votedSlideIds = new Set(values.slidePartners.map((partner) => partner.slideId));
  const creates = values.slideIds
    .filter((slideId) => !votedSlideIds.has(slideId))
    .map((slideId) => ({ slideId, vote: values.upvote ? 1 : -1 }));
  return { updates, creates };
}

/**
 * `_compute_like_info` (slide_slide.py:261-274): likes and dislikes are the
 * counts of the +1 and -1 votes; neutral votes are not grouped.
 */
export function likeInfo(votes: readonly number[]): {
  readonly likes: number;
  readonly dislikes: number;
} {
  return {
    likes: votes.filter((vote) => vote === 1).length,
    dislikes: votes.filter((vote) => vote === -1).length,
  };
}

/** `_compute_total` (slide_slide.py:256-259): website plus public views. */
export function totalViews(slideViews: number, publicViews: number): number {
  return slideViews + publicViews;
}

/**
 * `_compute_user_membership_id` (slide_slide.py:385-398): the current
 * partner's membership of a slide, with the Integer/Boolean defaults of an
 * empty recordset (vote 0, not completed).
 */
export function userMembership(values: {
  readonly slidePartners: readonly SlidePartnerRow[];
  readonly slideId: bigint;
  readonly partnerId: bigint;
}): { readonly userVote: number; readonly userHasCompleted: boolean } {
  const membership = values.slidePartners.find(
    (partner) => partner.slideId === values.slideId && partner.partnerId === values.partnerId,
  );
  return {
    userVote: membership?.vote ?? 0,
    userHasCompleted: membership?.completed ?? false,
  };
}

/**
 * `_compute_slide_views` (slide_slide.py:276-286): one view per membership.
 */
export function slideViewsCount(slidePartners: readonly SlidePartnerRow[]): number {
  return slidePartners.length;
}

/**
 * `_compute_embed_counts` (slide_slide.py:288-301): the sum of the external
 * embed view counters.
 */
export function embedViewsCount(embeds: readonly { readonly countViews: number }[]): number {
  return embeds.reduce((total, embed) => total + embed.countViews, 0);
}

/**
 * `_compute_is_new_slide` (slide_slide.py:188-190): a published slide newer
 * than seven days. The comparison is strict (`>`).
 */
export function isNewSlide(values: {
  readonly isPublished: boolean;
  readonly publishedDate: Date;
  readonly now: Date;
}): boolean {
  if (!values.isPublished) return false;
  return values.publishedDate.getTime() > values.now.getTime() - 7 * 24 * 60 * 60 * 1000;
}

/**
 * `_compute_category_completed` (slide_slide.py:322-328): an uncategorized
 * slide is never in a completed category; a category is completed when every
 * slide is (vacuously true for an empty category).
 */
export function categoryCompleted(categorySlideCompleted: readonly boolean[] | null): boolean {
  return categorySlideCompleted === null ? false : categorySlideCompleted.every(Boolean);
}

/**
 * `_compute_category_completion_time` (slide_slide.py:330-336): a category
 * lasts as long as its published slides together.
 */
export function categoryCompletionTime(
  slides: readonly { readonly isPublished: boolean; readonly completionTime: number }[],
): number {
  return slides
    .filter((slide) => slide.isPublished)
    .reduce((total, slide) => total + slide.completionTime, 0);
}

/** The statistics stored on a category slide. */
export interface CategorySlidesStatistics {
  readonly categoryId: bigint;
  readonly nbrDocument: number;
  readonly nbrVideo: number;
  readonly nbrInfographic: number;
  readonly nbrArticle: number;
  readonly nbrQuiz: number;
  readonly totalSlides: number;
}

/**
 * `slide.slide._compute_slides_statistics` (slide_slide.py:303-320): for each
 * category, the counts of its published non-category slides per category
 * selection. Categories without slides get zeroes.
 */
export function categorySlidesStatistics(values: {
  readonly categoryIds: readonly bigint[];
  readonly slides: readonly {
    readonly categoryId: bigint | null;
    readonly slideCategory: string;
    readonly isPublished: boolean;
    readonly isCategory: boolean;
  }[];
}): CategorySlidesStatistics[] {
  const result = new Map<bigint, { [key: string]: number }>(
    values.categoryIds.map((categoryId) => [
      categoryId,
      { nbrDocument: 0, nbrVideo: 0, nbrInfographic: 0, nbrArticle: 0, nbrQuiz: 0, totalSlides: 0 },
    ]),
  );
  const keys: Record<string, string> = {
    document: 'nbrDocument',
    video: 'nbrVideo',
    infographic: 'nbrInfographic',
    article: 'nbrArticle',
    quiz: 'nbrQuiz',
  };
  for (const slide of values.slides) {
    if (!slide.isPublished || slide.isCategory || slide.categoryId === null) continue;
    const stats = result.get(slide.categoryId);
    const key = keys[slide.slideCategory];
    if (!stats || !key) continue;
    stats[key] += 1;
    stats.totalSlides += 1;
  }
  return values.categoryIds.map((categoryId) => ({
    categoryId,
    ...(result.get(categoryId) as Omit<CategorySlidesStatistics, 'categoryId'>),
  }));
}
