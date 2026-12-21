// Pure ports of the embed computes of Odoo 20 website_slides.
// Sources: odoo-old/addons/website_slides/models/slide_slide.py
// (_compute_embed_code, _embed_increment) and slide_embed.py
// (_compute_website_name). The request, the base URL and the URL rewriting
// are inputs; the HTML is built as a plain string.

import type { VideoSourceType } from './slide-content';

/** Everything the embed computes read from a slide and the request. */
export interface EmbedCodeValues {
  readonly baseUrl: string;
  readonly slideId: bigint;
  readonly slideCategory: string;
  readonly sourceType: string;
  readonly videoSourceType: VideoSourceType | null;
  readonly videoUrl: string | null;
  readonly youtubeId: string | null;
  readonly googleDriveId: string | null;
  readonly vimeoId: string | null;
  /** `ir.http._url_for`; identity when the website has no rewrite. */
  readonly urlFor?: (path: string) => string;
}

export interface EmbedCodes {
  readonly embedCode: string | null;
  readonly embedCodeExternal: string | null;
}

/** The query string of a URL without its leading `?`, like `url_parse`. */
function urlQuery(url: string): string {
  const withoutHash = url.split('#', 1)[0] ?? '';
  const queryIndex = withoutHash.indexOf('?');
  return queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : '';
}

/**
 * `_compute_embed_code` (slide_slide.py:400-441): the iframe of each content
 * type. Videos embed their provider player (YouTube gets the original query
 * plus `theme=light`), external Drive documents use the Drive preview, and a
 * local document uses the two slides viewers with the classic 420x315 frame.
 * The vimeo markup is single-line here; Odoo's template literal adds
 * whitespace inside the HTML value, which is not semantic.
 */
export function embedCodes(values: EmbedCodeValues): EmbedCodes {
  const urlFor = values.urlFor ?? ((path: string) => path);
  const baseUrl = values.baseUrl.endsWith('/') ? values.baseUrl.slice(0, -1) : values.baseUrl;

  let embedCode: string | null = null;
  let embedCodeExternal: string | null = null;

  if (values.slideCategory === 'video') {
    if (values.videoSourceType === 'youtube') {
      const query = urlQuery(values.videoUrl ?? '');
      const queryParams = query ? `${query}&theme=light` : 'theme=light';
      embedCode = `<iframe src="//www.youtube-nocookie.com/embed/${values.youtubeId}?${queryParams}" allowFullScreen="true" frameborder="0" aria-label="YouTube"></iframe>`;
    } else if (values.videoSourceType === 'google_drive') {
      embedCode = `<iframe src="//drive.google.com/file/d/${values.googleDriveId}/preview" allowFullScreen="true" frameborder="0" aria-label="Google Drive"></iframe>`;
    } else if (values.videoSourceType === 'vimeo') {
      const vimeoId = values.vimeoId ?? '';
      if (vimeoId.includes('/')) {
        const [videoId, token] = vimeoId.split('/');
        embedCode = `<iframe src="https://player.vimeo.com/video/${videoId}?h=${token}&badge=0&amp;autopause=0&amp;player_id=0" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen aria-label="Vimeo"></iframe>`;
      } else {
        embedCode = `<iframe src="https://player.vimeo.com/video/${vimeoId}?badge=0&amp;autopause=0&amp;player_id=0" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen aria-label="Vimeo"></iframe>`;
      }
    }
  } else if (
    (values.slideCategory === 'infographic' || values.slideCategory === 'document') &&
    values.sourceType === 'external' &&
    values.googleDriveId
  ) {
    embedCode = `<iframe src="//drive.google.com/file/d/${values.googleDriveId}/preview" allowFullScreen="true" frameborder="0" aria-label="Google Drive"></iframe>`;
  } else if (values.slideCategory === 'document' && values.sourceType === 'local_file') {
    const slideUrl = baseUrl + urlFor(`/slides/embed/${values.slideId}?page=1`);
    const slideUrlExternal = baseUrl + urlFor(`/slides/embed_external/${values.slideId}?page=1`);
    const iframe = (src: string) =>
      `<iframe src="${src}" class="o_wslides_iframe_viewer" allowFullScreen="true" allow="clipboard-write" height="315" width="420" frameborder="0" aria-label="Embed code"></iframe>`;
    embedCode = iframe(slideUrl);
    embedCodeExternal = iframe(slideUrlExternal);
  }

  return {
    embedCode,
    embedCodeExternal: embedCodeExternal ?? embedCode,
  };
}

/** The netloc of a URL as werkzeug's `url_parse` sees it (empty when none). */
function netloc(url: string): string {
  const match = /^(?:[A-Za-z][A-Za-z0-9+.-]*:)?\/\/([^/?#]*)/.exec(url);
  return match?.[1] ?? '';
}

/**
 * `_embed_increment` (slide_slide.py:749-773): the view is counted per
 * referer, but a referer without a host (empty, or a relative path) is stored
 * as the empty value. Returns null for that empty value.
 */
export function embedIncrementUrl(url: string): string | null {
  return netloc(url) ? url : null;
}

/**
 * `slide.embed._compute_website_name` (slide_embed.py:19-22): the stored URL,
 * or `Unknown Website` when it is empty.
 */
export function embedWebsiteName(url: string | null): string {
  return url || 'Unknown Website';
}
