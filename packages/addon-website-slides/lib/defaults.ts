// Pure ports of the defaults and value preparation of Odoo 20
// website_slides. Sources: odoo-old/addons/website_slides/models/
// slide_channel.py, slide_slide.py and slide_channel_tag.py. The ORM create
// and write calls stay out of scope; the values they prepare are ported.

/**
 * Field defaults of `slide.channel` (slide_channel.py:71-193): training type,
 * sequence 10, color 0, latest promotion, open enrollment, public visibility,
 * and the karma defaults.
 */
export const CHANNEL_DEFAULTS = {
  channelType: 'training',
  sequence: 10,
  color: 0,
  promoteStrategy: 'latest',
  enroll: 'public',
  visibility: 'public',
  karmaGenChannelRank: 5,
  karmaGenChannelFinish: 10,
  karmaReview: 10,
  karmaSlideComment: 3,
  karmaSlideVote: 3,
} as const;

/**
 * Field defaults of `slide.slide` (slide_slide.py:53-100): sequence 0, a
 * document slide from a local file, not a preview, with the four quiz rewards.
 */
export const SLIDE_DEFAULTS = {
  sequence: 0,
  slideCategory: 'document',
  sourceType: 'local_file',
  isPreview: false,
  isCategory: false,
  quizRewards: [10, 7, 5, 2] as const,
} as const;

/** `slide.channel.tag.sequence` default (slide_channel_tag.py:29). */
export const SLIDE_CHANNEL_TAG_DEFAULTS = { sequence: 10 } as const;

/** `slide.channel.tag.group` defaults (slide_channel_tag.py:16-20,35-37). */
export const SLIDE_CHANNEL_TAG_GROUP_DEFAULTS = {
  sequence: 10,
  isPublished: true,
} as const;

/** Odoo's `is_html_empty` (odoo/tools/mail.py:532-545). */
export function isHtmlEmpty(htmlContent: string | null): boolean {
  if (!htmlContent) return true;
  const iconRegex =
    /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]?)?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;
  const tagRegex =
    /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;
  const textContent = unescapeHtml(htmlContent.replace(tagRegex, ''));
  return !textContent.trim() && !iconRegex.test(htmlContent);
}

/** Python's `html.unescape` for the entities Odoo's description HTML uses. */
function unescapeHtml(value: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: '\u00a0',
  };
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (entity, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return named[body] ?? entity;
  });
}

/** A translated HTML value: one string per language, or a single string. */
export type TranslatedValue = string | Readonly<Record<string, string>>;

/**
 * `_populate_description_short` (slide_channel.py:486-507): an empty short
 * description is filled with the description, per language, but only when the
 * stored description and short description already agree (so an explicitly
 * different short description is never overwritten). A single-language result
 * is returned as a string, like Odoo.
 */
export function populateDescriptionShort(values: {
  readonly description: TranslatedValue | null;
  readonly descriptionShort?: TranslatedValue | null;
  readonly existing: Readonly<Record<string, { description?: string; descriptionShort?: string }>>;
  readonly lang?: string;
}): TranslatedValue | null {
  const lang = values.lang ?? 'en_US';
  if (!values.description) return values.descriptionShort ?? null;
  const descriptionDict: Readonly<Record<string, string>> =
    typeof values.description === 'object' ? values.description : { [lang]: values.description };
  const shortSource = values.descriptionShort;
  const descriptionShortDict: Record<string, string> =
    shortSource === null || shortSource === undefined
      ? { [lang]: '' }
      : typeof shortSource === 'object'
        ? { ...shortSource }
        : { [lang]: shortSource };

  for (const [language, description] of Object.entries(descriptionDict)) {
    const existing = values.existing[language] ?? {};
    if (
      isHtmlEmpty(descriptionShortDict[language] ?? null) &&
      !isHtmlEmpty(description) &&
      (existing.description ?? null) === (existing.descriptionShort ?? null)
    ) {
      descriptionShortDict[language] = description;
    }
  }
  const languages = Object.keys(descriptionShortDict);
  return languages.length === 1
    ? (descriptionShortDict[languages[0] as string] as string)
    : descriptionShortDict;
}

/**
 * `slide.channel.copy_data` (slide_channel.py:528-534): copying a members-only
 * channel forces the invitation policy unless the copy explicitly provides an
 * enroll value.
 */
export function copyChannelData(values: {
  readonly visibility: string;
  readonly currentEnroll: string;
  readonly enrollProvided: boolean;
}): string {
  if (!values.enrollProvided && values.visibility === 'members') return 'invite';
  return values.currentEnroll;
}

/** The slide values prepared by `create` (slide_slide.py:606-640). */
export interface PreparedSlideCreateValues {
  readonly isPreview: boolean;
  readonly isPublished: boolean;
  readonly publishedDate: Date | null;
}

/**
 * `slide.slide.create` value preparation (slide_slide.py:606-640): a slide is
 * only dated when its channel's publisher is allowed to publish; a category
 * is always a published preview; and a published slide without a date gets
 * now.
 */
export function prepareSlideCreateValues(values: {
  readonly channelCanPublish: boolean;
  readonly isCategory: boolean;
  readonly isPreview: boolean;
  readonly isPublished: boolean;
  readonly publishedDate: Date | null;
  readonly now: Date;
}): PreparedSlideCreateValues {
  let publishedDate = values.channelCanPublish ? values.publishedDate : null;
  const isCategory = values.isCategory;
  const isPreview = isCategory ? true : values.isPreview;
  const isPublished = isCategory ? true : values.isPublished;
  if (isPublished && !publishedDate) publishedDate = values.now;
  return { isPreview, isPublished, publishedDate };
}

/** The slide values prepared by `write` (slide_slide.py:642-683). */
export interface PreparedSlideWriteValues {
  readonly isPreview?: boolean;
  readonly isPublished?: boolean;
  readonly url?: string | null;
  readonly htmlContent?: string | null;
}

/**
 * `slide.slide.write` value preparation (slide_slide.py:642-683): writing a
 * category forces preview and publication, and changing the slide category
 * clears the incompatible content, an article keeps HTML and drops the URL,
 * any other category keeps the URL and drops the HTML. An explicitly written
 * value is kept (Odoo merges `{'url': False, **values}`).
 */
export function prepareSlideWriteValues(values: {
  readonly isCategory?: boolean;
  readonly slideCategory?: string;
  readonly url?: string | null;
  readonly htmlContent?: string | null;
}): PreparedSlideWriteValues {
  const result: {
    isPreview?: boolean;
    isPublished?: boolean;
    url?: string | null;
    htmlContent?: string | null;
  } = {};
  if (values.isCategory) {
    result.isPreview = true;
    result.isPublished = true;
  }
  if (values.slideCategory !== undefined) {
    if (values.slideCategory === 'article') {
      if (values.url === undefined) result.url = null;
    } else if (values.htmlContent === undefined) {
      result.htmlContent = null;
    }
  }
  return result;
}
