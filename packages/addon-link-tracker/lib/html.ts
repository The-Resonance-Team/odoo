// Pure ports of addons/link_tracker/tools/html.py.
// lxml parses and serializes the document; the caller passes a plain element
// tree with the same shape (tag, attributes, text, children, comments).

/** `MAX_LABEL_LENGTH` (tools/html.py:8). */
export const MAX_LABEL_LENGTH = 40;

export interface HtmlComment {
  readonly comment: string;
}

export interface HtmlElement {
  readonly tag: string;
  readonly attributes?: Readonly<Record<string, string | undefined>>;
  /** lxml `element.text`: the text before the first child. */
  readonly text?: string | null;
  readonly children?: readonly HtmlNode[];
}

export type HtmlNode = HtmlElement | HtmlComment;

export function isHtmlComment(node: HtmlNode): node is HtmlComment {
  return 'comment' in node;
}

/** `root_node.iter(tag="a")`: every descendant element in document order. */
function* descendants(node: HtmlNode): Generator<HtmlElement> {
  if (isHtmlComment(node)) return;
  yield node;
  for (const child of node.children ?? []) yield* descendants(child);
}

export interface LinkOptions {
  /** URL pattern to skip, e.g. `/^mailto:|tel:|sms:/`. */
  readonly skipRegex?: RegExp;
  /** URL prefix to skip, e.g. the short-URL schema. */
  readonly skipPrefix?: string;
  /** URL regexes to skip, matched with a `([#?/]|$)` boundary. */
  readonly skipList?: readonly string[];
}

export interface FoundLink {
  readonly node: HtmlElement;
  readonly url: string;
  readonly label: string;
}

/**
 * `find_links_with_urls_and_labels` (tools/html.py:11-45): anchors with an
 * href, made absolute when they start with `/`, `?` or `#`, minus the skipped
 * ones. The label is the stripped anchor text or the first media label,
 * truncated to 40 characters.
 */
export function findLinksWithUrlsAndLabels(
  root: HtmlNode,
  baseUrl: string,
  options: LinkOptions = {},
): FoundLink[] {
  const links: FoundLink[] = [];
  for (const node of descendants(root)) {
    if (node.tag !== 'a') continue;
    const originalUrl = node.attributes?.href;
    if (!originalUrl) continue;
    const absoluteUrl =
      originalUrl.startsWith('/') || originalUrl.startsWith('?') || originalUrl.startsWith('#')
        ? baseUrl + originalUrl
        : originalUrl;
    if (options.skipRegex?.test(absoluteUrl)) continue;
    if (options.skipPrefix && absoluteUrl.startsWith(options.skipPrefix)) continue;
    if (options.skipList?.some((item) => new RegExp(`${item}([#?/]|$)`).test(absoluteUrl))) {
      continue;
    }
    const text = node.text?.trim();
    const label = text
      ? text.slice(0, MAX_LABEL_LENGTH)
      : getLabelFromElements(node.children ?? []).slice(0, MAX_LABEL_LENGTH);
    links.push({ node, url: absoluteUrl, label });
  }
  return links;
}

/**
 * `_get_label_from_elements` (tools/html.py:48-64): the first extractable
 * label. An image contributes its alt text or file name, comments are skipped
 * and an Outlook hack paragraph is searched recursively.
 */
export function getLabelFromElements(
  elements: readonly HtmlNode[],
  imagePrefix = '[media] ',
): string {
  for (const element of elements) {
    if (isHtmlComment(element)) continue;
    if (element.tag === 'img') {
      const alt = element.attributes?.alt;
      if (alt) return `${imagePrefix}${alt}`;
      const src = element.attributes?.src;
      if (src) return `${imagePrefix}${src.split('/').at(-1) ?? ''}`;
      return '';
    }
    if (element.tag === 'p' && element.attributes?.class === 'o_outlook_hack') {
      const label = getLabelFromElements(element.children ?? []);
      if (label) return label;
    }
  }
  return '';
}

export interface ShortenLinksOptions extends LinkOptions {
  /** `_should_track_node` (mail_render_mixin.py:71-73); defaults to true. */
  readonly shouldTrackNode?: (node: HtmlElement) => boolean;
  /** link.tracker search_or_create for one url and label; its short URL. */
  readonly shorten: (urlAndLabel: {
    readonly url: string;
    readonly label: string;
  }) => string | null;
}

export interface ShortenLinkAssignment {
  readonly node: HtmlElement;
  readonly url: string;
  readonly label: string;
  readonly shortUrl: string | null;
}

/**
 * `_shorten_links` (mail_render_mixin.py:23-69) after parsing: discover the
 * links, apply `_should_track_node`, and resolve a short URL for each. The
 * caller merges link_tracker_vals into `shorten`, sets each href, and
 * serializes the tree (lxml, and Markup preservation, stay there).
 */
export function planShortenLinks(
  root: HtmlNode,
  baseUrl: string,
  options: ShortenLinksOptions,
): ShortenLinkAssignment[] {
  const shouldTrack = options.shouldTrackNode ?? (() => true);
  return findLinksWithUrlsAndLabels(root, baseUrl, options)
    .filter((link) => shouldTrack(link.node))
    .map((link) => ({
      ...link,
      shortUrl: options.shorten({ url: link.url, label: link.label }),
    }));
}
