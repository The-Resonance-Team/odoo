// Pure ports of the website_slides_survey extensions of slide.slide.
// Source: odoo-old/addons/website_slides_survey/models/slide_slide.py
//   _compute_name                  :69-73
//   _compute_mark_complete_actions :75-79
//   _compute_is_preview            :81-85
//   _compute_slide_icon_class      :87-91
//   _compute_slide_type            :93-98
// The base computes the overrides call live in
// odoo-old/addons/website_slides/models/slide_slide.py:
//   _compute_mark_complete_actions :222-236
//   _compute_slide_icon_class      :337-352
//   _compute_slide_type            :354-381
// The ORM compute/store wiring stays in the caller.

export interface CertificationSlideNameValues {
  /** `slide.name`; null is Odoo's False. */
  readonly name: string | null;
  /** `slide.survey_id.title`; null when there is no survey. */
  readonly surveyTitle: string | null;
}

/**
 * `_compute_name` (slide_slide.py:69-73): an unnamed certification slide takes
 * the title of its survey. An existing name is kept, and an empty survey title
 * leaves the name empty.
 */
export function computeCertificationSlideName(values: CertificationSlideNameValues): string {
  return values.name || values.surveyTitle || '';
}

export interface MarkCompleteActions {
  readonly canSelfMarkUncompleted: boolean;
  readonly canSelfMarkCompleted: boolean;
}

/**
 * `_compute_mark_complete_actions` (slide_slide.py:75-79): a certification
 * slide can never be marked (un)completed by hand, even by a channel member.
 * Every other slide keeps the website_slides base decision (:222-236): a
 * published slide of a member can be marked uncompleted, and marked completed
 * unless it is a quiz or has questions.
 */
export function computeMarkCompleteActions(values: {
  readonly slideCategory: string;
  readonly websitePublished: boolean;
  readonly isMember: boolean;
  readonly hasQuestions: boolean;
}): MarkCompleteActions {
  if (values.slideCategory === 'certification') {
    return { canSelfMarkUncompleted: false, canSelfMarkCompleted: false };
  }
  const canMark = values.websitePublished && values.isMember;
  return {
    canSelfMarkUncompleted: canMark,
    canSelfMarkCompleted: canMark && values.slideCategory !== 'quiz' && !values.hasQuestions,
  };
}

/**
 * `_compute_is_preview` (slide_slide.py:81-85): a certification slide is never
 * a preview. For the other slides the compute only assigns False when the value
 * is false, so a true preview stays true.
 */
export function computeIsPreview(values: {
  readonly slideCategory: string;
  readonly isPreview: boolean;
}): boolean {
  if (values.slideCategory === 'certification' || !values.isPreview) {
    return false;
  }
  return values.isPreview;
}

/** The website_slides base icon map (slide_slide.py:339-350). */
const BASE_ICON_BY_SLIDE_TYPE: Readonly<Record<string, string>> = {
  image: 'image',
  article: 'article',
  quiz: 'help_outline',
  pdf: 'picture_as_pdf',
  sheet: 'table_chart',
  doc: 'description',
  slides: 'slideshow',
  youtube_video: 'oi_youtube-play',
  google_drive_video: 'play_circle',
  vimeo_video: 'oi_vimeo',
};

/**
 * `_compute_slide_icon_class` (slide_slide.py:87-91): a certification slide
 * uses the trophy icon; the base map (:337-352) decides the others and falls
 * back to 'description'.
 */
export function computeSlideIconClass(slideType: string | null): string {
  if (slideType === 'certification') {
    return 'trophy';
  }
  return (slideType && BASE_ICON_BY_SLIDE_TYPE[slideType]) || 'description';
}

export interface SlideTypeValues {
  readonly slideCategory: string;
  /** `slide.source_type`. */
  readonly sourceType: string | null;
  /** `slide.video_source_type`. */
  readonly videoSourceType: string | null;
  /** The current `slide.slide_type`, read by the document branch. */
  readonly slideType: string | null;
}

/**
 * `_compute_slide_type` (slide_slide.py:93-98 over the base :354-381): the
 * certification category always wins with 'certification'. The other branches
 * are the base ones: local documents are PDFs, other documents keep one of the
 * pdf/sheet/doc/slides types or become empty, and the media categories map to
 * their type. Odoo's False is null.
 */
export function computeSlideType(values: SlideTypeValues): string | null {
  let slideType: string | null;
  if (values.slideCategory === 'document') {
    if (values.sourceType === 'local_file') {
      slideType = 'pdf';
    } else if (
      values.slideType === null ||
      !['pdf', 'sheet', 'doc', 'slides'].includes(values.slideType)
    ) {
      slideType = null;
    } else {
      slideType = values.slideType;
    }
  } else if (values.slideCategory === 'infographic') {
    slideType = 'image';
  } else if (values.slideCategory === 'article') {
    slideType = 'article';
  } else if (values.slideCategory === 'quiz') {
    slideType = 'quiz';
  } else if (values.slideCategory === 'video' && values.videoSourceType === 'youtube') {
    slideType = 'youtube_video';
  } else if (values.slideCategory === 'video' && values.videoSourceType === 'google_drive') {
    slideType = 'google_drive_video';
  } else if (values.slideCategory === 'video' && values.videoSourceType === 'vimeo') {
    slideType = 'vimeo_video';
  } else {
    slideType = null;
  }

  if (values.slideCategory === 'certification') {
    slideType = 'certification';
  }
  return slideType;
}

/**
 * `create` (slide_slide.py:100-106): every created slide carrying a survey is
 * turned into a certification slide before the challenge category is ensured.
 */
export function selectSlidesToCertify(
  slides: readonly { readonly id: bigint; readonly surveyId: bigint | null }[],
): readonly bigint[] {
  return slides.filter((slide) => slide.surveyId !== null).map((slide) => slide.id);
}
