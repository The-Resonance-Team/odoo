// Public entry point: forum HTML content filtering and create checks.
// docs/diff/website_forum.md maps every method.

export {
  addNofollowToLinks,
  canBypassMediaDialogRights,
  hasForbiddenEditorMarkup,
  isHtmlEmpty,
  isSingleEmail,
  postCreateContentError,
  updateContent,
} from './lib/content';
export type { ContentUpdate, ContentUpdateValues } from './lib/content';
