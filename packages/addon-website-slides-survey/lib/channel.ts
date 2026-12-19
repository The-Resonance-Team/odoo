// Pure parts of the website_slides_survey statistics.
// Sources:
//   odoo-old/addons/website_slides_survey/models/survey_survey.py
//     _compute_slide_channel_data :22-26
//   odoo-old/addons/website_slides_survey/models/slide_slide.py
//     nbr_certification field     :56
//   odoo-old/addons/website_slides_survey/models/slide_channel.py
//     nbr_certification field     :20
// The fields reuse _compute_slides_statistics of website_slides:
//   slide_slide.py  :302-319
//   slide_channel.py:333-352
// The searches and the read_group stay in the caller; these helpers count
// already scoped rows.

export interface SlideChannelLink {
  /** `slide.channel_id`; null is the empty many2one. */
  readonly channelId: bigint | null;
}

/**
 * `_compute_slide_channel_data` (survey_survey.py:22-26): the channels of the
 * survey's slides, deduplicated in first occurrence order, and their count.
 */
export function computeSlideChannelData(slides: readonly SlideChannelLink[]): {
  readonly channelIds: readonly bigint[];
  readonly count: number;
} {
  const channelIds: bigint[] = [];
  for (const slide of slides) {
    if (slide.channelId !== null && !channelIds.includes(slide.channelId)) {
      channelIds.push(slide.channelId);
    }
  }
  return { channelIds, count: channelIds.length };
}

export interface SlideStatisticRow {
  readonly slideCategory: string;
  readonly isPublished: boolean;
  readonly isCategory: boolean;
  /** The model's `active` flag; both read_groups apply Odoo's active filter. */
  readonly active?: boolean;
}

/**
 * The `nbr_certification` entry of `_compute_slides_statistics`: the count of
 * published, non-category slides whose category is 'certification', among the
 * rows already scoped to one channel or one category slide. Inactive slides do
 * not count.
 */
export function countCertificationSlides(rows: readonly SlideStatisticRow[]): number {
  let count = 0;
  for (const row of rows) {
    if (row.active === false) continue;
    if (!row.isPublished || row.isCategory) continue;
    if (row.slideCategory === 'certification') count += 1;
  }
  return count;
}
