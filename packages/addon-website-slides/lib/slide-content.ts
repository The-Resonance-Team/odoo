// Pure ports of the content computes of Odoo 20 website_slides'
// slide.slide. Source: odoo-old/addons/website_slides/models/slide_slide.py.
// The external metadata fetches (HTTP) and the ORM writes stay out of scope;
// URL parsing, slide typing and the embed semantics are ported.

/** `video_source_type` selection values. */
export type VideoSourceType = 'youtube' | 'google_drive' | 'vimeo';

/** `slide_type` selection values. */
export type SlideType =
  | 'image'
  | 'article'
  | 'quiz'
  | 'pdf'
  | 'sheet'
  | 'doc'
  | 'slides'
  | 'youtube_video'
  | 'google_drive_video'
  | 'vimeo_video';

/**
 * `slide.slide.YOUTUBE_VIDEO_ID_REGEX`
 * (slide_slide.py:35): a YouTube URL with an 11-character video id. Python's
 * `\w` is Unicode-aware, so the id class is letters/digits/underscore/dash.
 */
const YOUTUBE_VIDEO_ID_REGEX =
  /^(?:(?:https?:)?\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube(-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\p{L}\p{N}_-]{11})\S*$/u;

/** `GOOGLE_DRIVE_DOCUMENT_ID_REGEX` (slide_slide.py:36). */
const GOOGLE_DRIVE_DOCUMENT_ID_REGEX =
  /(^https:\/\/docs.google.com|^https:\/\/drive.google.com).*\/d\/([^/]*)/;

/** `VIMEO_VIDEO_ID_REGEX` (slide_slide.py:37); searched, not anchored. */
const VIMEO_VIDEO_ID_REGEX =
  /\/\/(player.)?vimeo.com\/(?:[a-z]*\/)*([0-9]{6,11})\/?([0-9a-z]{6,11})?[?]?.*/;

/**
 * `_compute_video_source_type` (slide_slide.py:443-456): YouTube first (only
 * with an 11-character id), then Google Drive, then Vimeo. A URL that matches
 * none leaves the source empty.
 */
export function videoSourceType(videoUrl: string | null): VideoSourceType | null {
  if (!videoUrl) return null;
  const youtube = YOUTUBE_VIDEO_ID_REGEX.exec(videoUrl);
  if (youtube && youtube[2] !== undefined && youtube[2].length === 11) return 'youtube';
  if (GOOGLE_DRIVE_DOCUMENT_ID_REGEX.test(videoUrl)) return 'google_drive';
  if (VIMEO_VIDEO_ID_REGEX.exec(videoUrl)) return 'vimeo';
  return null;
}

/**
 * `_compute_youtube_id` (slide_slide.py:458-468): the id is kept only when the
 * source is YouTube and the id has exactly 11 characters.
 */
export function youtubeVideoId(values: {
  readonly videoUrl: string | null;
  readonly videoSourceType: VideoSourceType | null;
}): string | null {
  if (!values.videoUrl || values.videoSourceType !== 'youtube') return null;
  const match = YOUTUBE_VIDEO_ID_REGEX.exec(values.videoUrl);
  return match && match[2] !== undefined && match[2].length === 11 ? match[2] : null;
}

/**
 * `_compute_vimeo_id` (slide_slide.py:470-485): a privacy-restricted Vimeo
 * video carries a token after the id; both are kept as `id/token` because the
 * embed needs the token as its `h` parameter.
 */
export function vimeoVideoId(values: {
  readonly videoUrl: string | null;
  readonly videoSourceType: VideoSourceType | null;
}): string | null {
  if (!values.videoUrl || values.videoSourceType !== 'vimeo') return null;
  const match = VIMEO_VIDEO_ID_REGEX.exec(values.videoUrl);
  if (!match || match[2] === undefined) return null;
  return match[3] ? `${match[2]}/${match[3]}` : match[2];
}

/**
 * `_compute_google_drive_id` (slide_slide.py:487-499): the first URL among
 * `url`, document, image and video links is parsed for a Drive `/d/<id>`.
 */
export function googleDriveDocumentId(url: string | null): string | null {
  if (!url) return null;
  const match = GOOGLE_DRIVE_DOCUMENT_ID_REGEX.exec(url);
  return match && match[2] !== undefined ? match[2] : null;
}

/**
 * `_compute_slide_type` (slide_slide.py:355-383): local documents are PDFs,
 * infographics images, articles articles and quizzes quizzes; videos follow
 * their source. An external document keeps a previously detected
 * pdf/sheet/doc/slides type, and everything else resets to empty.
 */
export function slideType(values: {
  readonly slideCategory: string;
  readonly sourceType: string;
  readonly videoSourceType: VideoSourceType | null;
  readonly currentSlideType: SlideType | null;
}): SlideType | null {
  if (values.slideCategory === 'document') {
    if (values.sourceType === 'local_file') return 'pdf';
    const kept: readonly (SlideType | null)[] = ['pdf', 'sheet', 'doc', 'slides'];
    return kept.includes(values.currentSlideType) ? values.currentSlideType : null;
  }
  if (values.slideCategory === 'infographic') return 'image';
  if (values.slideCategory === 'article') return 'article';
  if (values.slideCategory === 'quiz') return 'quiz';
  if (values.slideCategory === 'video') {
    if (values.videoSourceType === 'youtube') return 'youtube_video';
    if (values.videoSourceType === 'google_drive') return 'google_drive_video';
    if (values.videoSourceType === 'vimeo') return 'vimeo_video';
  }
  return null;
}

/**
 * `_compute_slide_icon_class` (slide_slide.py:338-353): the UI icon of a
 * slide type, `description` when the type is empty or unknown.
 */
export function slideIconClass(type: SlideType | null): string {
  const icons: Record<SlideType, string> = {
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
  return type ? (icons[type] ?? 'description') : 'description';
}

/** True when the bytes start with the PDF magic header (`%PDF-`). */
export function isPdfContent(content: Uint8Array | string): boolean {
  const header =
    typeof content === 'string' ? content.slice(0, 5) : String.fromCharCode(...content.slice(0, 5));
  return header === '%PDF-';
}

/**
 * `_get_completion_time_pdf` (slide_slide.py:1308-1319): a PDF is assumed to
 * take five minutes per page, expressed in hours. Parsing the page count out
 * of the bytes is the PDF library's job and stays a gap; the caller passes it.
 */
export function completionTimeForPdfPages(pageCount: number): number {
  return (5 * pageCount) / 60;
}
