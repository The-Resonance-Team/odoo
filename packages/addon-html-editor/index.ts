// Public entry point: pure ports of Odoo 20 html_editor server-side behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// records, controllers, views, assets and translations are not ported;
// docs/diff/html_editor.md maps every method to ported, out of scope or unknown.

export {
  applyPatch,
  EMPTY_OPERATION_TAG,
  generateComparison,
  generatePatch,
  HTML_ATTRIBUTES_TO_REMOVE,
  HTML_TAG_ISOLATION_REGEX,
  LINE_SEPARATOR,
  OPERATION_SEPARATOR,
  PATCH_OPERATION_ADD,
  PATCH_OPERATION_CONTENT,
  PATCH_OPERATION_LINE_AT,
  PATCH_OPERATION_REMOVE,
  PATCH_OPERATION_REPLACE,
  PATCH_OPERATIONS,
  SAME_TAG_REPLACE_FIXER,
  UNNECESSARY_REPLACE_FIXER,
} from './lib/diff-patch';
export { generateUnifiedDiff, indentHtml, unifiedDiff } from './lib/unified-diff';

export type {
  FieldEditResult,
  HtmlFieldHistory,
  HtmlFieldRevision,
  HtmlFieldRevisionMetadata,
  RevisionInfo,
} from './lib/history';
export {
  buildRevision,
  comparisonAtRevision,
  computeHistoryMetadata,
  contentAtRevision,
  DEFAULT_HISTORY_SIZE_LIMIT,
  insertRevision,
  nextRevisionId,
  recordFieldEdit,
  unifiedDiffAtRevision,
} from './lib/history';

export type { HtmlFieldWriteNotification } from './lib/history-divergence';
export {
  DIVERGING_HISTORY_REGEX,
  historyCommitIds,
  htmlFieldWriteNotification,
  isHistoryDivergent,
  keepLatestHistoryCommit,
  lastHistoryCommitId,
} from './lib/history-divergence';

export type { IconIndex } from './lib/icons';
export { buildIconIndex, normalizeIconText, removeAccents, searchIcons } from './lib/icons';

export type { ParsedSvgOptions, SvgUserColor } from './lib/svg';
export {
  isValidCssColor,
  parseSvgColorOptions,
  substituteSvgColors,
  svgColorMapping,
  updateSvgColors,
} from './lib/svg';

export type { HtmlNodeLike } from './lib/html-to-text';
export { htmlToText } from './lib/html-to-text';

export type { HtmlFieldSanitizeOptions, ImageUrlSource } from './lib/qweb-fields';
export {
  htmlFieldContent,
  htmlFieldSanitizeAttributes,
  many2oneBrandingAttributes,
  parseDateValue,
  parseDatetimeValue,
  parseDurationValue,
  parseFloatValue,
  parseImageUrl,
  parseIntegerValue,
  parseMonetaryValue,
  parseSelectionValue,
  textFieldValue,
  translationState,
  valueFromString,
} from './lib/qweb-fields';

export type { AttachmentLike } from './lib/attachments';
export {
  attachmentImageSrc,
  attachmentLocalUrl,
  isSupportedImageMimetype,
  MEDIA_FIELDS,
  SUPPORTED_IMAGE_MIMETYPES,
} from './lib/attachments';

export type { EditorChannelTuple, EditorCollaborationChannel } from './lib/collaboration';
export {
  buildEditorCollaborationChannel,
  CONTEXT_KEYS,
  EDITOR_COLLABORATION_CHANNEL_REGEX,
  editorContext,
  parseEditorCollaborationChannel,
} from './lib/collaboration';

export { DEFAULT_PALETTE } from './lib/palette';
