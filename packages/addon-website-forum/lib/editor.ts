// Pure ports of the website_forum editor and tags-wrapper helpers.
// Source: odoo-old/addons/website_forum/static/src (pinned 67611077d3ee):
// components/website_forum_tags_wrapper.js,
// components/website_forum_wysiwyg/{website_forum_wysiwyg,resizer_hook}.js,
// plugins/{font_type_plugin,plugin_sets}.js and interactions/website_forum.js.
// DOM access and components stay in the caller.

export interface FontTypeItem {
  readonly tagName: string;
}

/** `onCloseIntroClick` (website_forum.js): the welcome cookie lasts one year. */
export const FORUM_WELCOME_COOKIE_MAX_AGE = 24 * 60 * 60 * 365;

/** `ForumFontTypePlugin` (font_type_plugin.js): headings are not font choices. */
export function fontTypeItems(
  items: readonly FontTypeItem[],
  headingTags: readonly string[],
): FontTypeItem[] {
  const headings = headingTags.map((tag) => tag.toUpperCase());
  return items.filter((item) => !headings.includes(item.tagName.toUpperCase()));
}

/** `ForumFontTypePlugin` (font_type_plugin.js): the removed powerbox commands. */
export function powerboxItems<T extends { readonly commandId: string }>(
  items: readonly T[],
  excludedCommandIds: readonly string[],
): T[] {
  return items.filter((item) => !excludedCommandIds.includes(item.commandId));
}

export const FORUM_EXCLUDED_POWERBOX_COMMANDS = [
  'setTagHeading1',
  'setTagHeading2',
  'setTagHeading3',
] as const;

/** `plugin_sets.js`: the plugins kept for the full and basic editors. */
export function pluginIdsForMode(
  mainPluginIds: readonly string[],
  fullEdit: boolean,
  removedPluginIds: readonly string[] = [
    'colorUi',
    'file',
    'iconColor',
    'tableBorder',
    'powerButtons',
    'fontFamily',
    'fontSize',
  ],
  fullEditOnlyPluginIds: readonly string[] = [
    'link',
    'linkPaste',
    'mediaUrlPaste',
    'imageCrop',
    'media',
  ],
): { readonly fullEdit: string[]; readonly basic: string[] } {
  const fullEditIds = mainPluginIds.filter((id) => !removedPluginIds.includes(id));
  return {
    fullEdit: fullEditIds,
    basic: fullEditIds.filter((id) => !fullEditOnlyPluginIds.includes(id)),
  };
}

export interface WysiwygContentValues {
  readonly contentAttribute: string | null;
  readonly value: string;
  readonly sanitize: (html: string) => string;
}

/** `getTextAreaContent` (website_forum_wysiwyg.js): empty content is one empty paragraph. */
export function wysiwygContent(values: WysiwygContentValues): string {
  let content = values.contentAttribute || values.value || '';
  content = values.sanitize(content);
  if (!content.trim()) {
    content = '<p><br></p>';
  }
  return content;
}

/** `cleanImageClasses` (website_forum_wysiwyg.js): OPW 769721 classes are dropped. */
export function cleanImageClassNames(classNames: readonly string[]): string[] {
  const removed = ['o_we_selected_image', 'float-start'];
  return classNames.filter((className) => !removed.includes(className));
}

/** `setup` (website_forum_tags_wrapper.js): the initial ids from the JSON data. */
export function tagsWrapperDefaultValue(initValue: string | undefined): number[] {
  const parsed = JSON.parse(initValue || '[]') as { readonly id: number }[];
  return parsed.map((entry) => entry.id);
}

export interface CreateTagValues {
  readonly karma: number;
  readonly editKarma: number;
  readonly searchValue: string | undefined;
  readonly choiceLabels: readonly string[];
  readonly selectedValues: readonly string[];
}

/** `showCreateOption` (website_forum_tags_wrapper.js). */
export function showCreateTagOption(values: CreateTagValues): boolean {
  return (
    values.karma >= values.editKarma &&
    (values.searchValue?.length ?? 0) >= 2 &&
    !values.choiceLabels.some((label) => label === values.searchValue) &&
    !values.selectedValues.some((value) => value === `_${values.searchValue?.trim()}`)
  );
}

/** `onCreateOption` (website_forum_tags_wrapper.js): comma-separated new tags. */
export function createTagChoices(
  value: string,
): { readonly label: string; readonly value: string }[] {
  return value.split(',').map((choice) => ({ label: choice.trim(), value: `_${choice.trim()}` }));
}

export interface ExpandAnswerAction {
  readonly toggleClasses: readonly string[];
  readonly addClasses: readonly string[];
  readonly removeClasses: readonly string[];
}

/** `onExpandAnswerClick` (website_forum.js): expand or discard an answer. */
export function expandAnswerAction(kind: 'expand' | 'discard'): ExpandAnswerAction {
  if (kind === 'expand') {
    return {
      toggleClasses: ['o_expand', 'min-vh-100', 'w-lg-50'],
      addClasses: [],
      removeClasses: [],
    };
  }
  return {
    toggleClasses: [],
    addClasses: ['w-lg-50'],
    removeClasses: ['o_expand', 'min-vh-100'],
  };
}

/** `useResizer` (resizer_hook.js): the dragged height, never below the minimum. */
export function resizerHeight(
  startHeight: number,
  startPageY: number,
  pageY: number,
  minHeight = 100,
): number {
  return Math.max(startHeight + (pageY - startPageY), minHeight);
}

/** `setup` (website_forum.js): the register button points at the login redirect. */
export function forumRegisterLoginUrl(origin: string, href: string): string {
  return `${origin}/odoo?redirect=${encodeURIComponent(href)}`;
}
