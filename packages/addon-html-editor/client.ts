// Public entry point: pure ports of Odoo 20 html_editor browser-side
// utilities that take plain values. The DOM, services, events and assets stay
// with the caller. Implementation lives in lib/ and is private.

export {
  cleanZWChars,
  deduceLinkUrl,
  deduceURLfromText,
  EMAIL_REGEX,
  normalizeLinkUrlInput,
  PHONE_REGEX,
  URL_REGEX,
} from './lib/link-utils';

export {
  getIconType,
  hasSameClasses,
  hasSameStyleAttributes,
  headingTags,
  iconClasses,
  iconTags,
  ICON_SELECTOR,
  ICON_SIZE_CLASS_REGEX,
  isButton,
  isElement,
  isHeadingRelatedElement,
  isIconElement,
  isMediaElement,
  isNotEditableNode,
  isOverlapping,
  isSelfClosingElement,
  isTableCell,
  isTextNode,
  isWhitespace,
  isZWS,
  isZwnbsp,
  MEDIA_SELECTOR,
  paragraphRelatedElements,
  paragraphRelatedElementsSelector,
  QWEB_STYLE_ATTRS,
  selfClosingElementTags,
  selfClosingHtmlTags,
  selfClosingXmlTags,
  whitespace,
  ZERO_WIDTH_CHARS,
} from './lib/dom-info';

export {
  flowContent,
  isAllowedContent,
  isListElement,
  isListItemElement,
  isParagraphRelatedElement,
  isPhrasingContent,
  listContainers,
  listElementSelector,
  listItem,
  listItemElementSelector,
  phrasingContent,
  phrasingTagNames,
} from './lib/content-model';

export { blockTagNames, isBlock, isBlockTag, isInlineWithBlockFlowInside } from './lib/blocks';

export {
  baseContainerGlobalSelector,
  BASE_CONTAINER_CLASS,
  getBaseContainerSelector,
  resolveBaseContainerName,
  SUPPORTED_BASE_CONTAINER_NAMES,
} from './lib/base-container';

export type { ColorNodeLike, ColorValue } from './lib/color';
export {
  BG_CLASSES_REGEX,
  COLOR_COMBINATION_CLASSES_REGEX,
  COLOR_PALETTE_COMPATIBILITY_COLOR_NAMES,
  DEFAULT_PALETTE,
  EDITOR_COLOR_CSS_VARIABLES,
  getColorOrClass,
  hasTextColorClass,
  isColorCombinationName,
  isColorGradient,
  TEXT_CLASSES_REGEX,
} from './lib/color';

export type { HtmlStyleLike } from './lib/formatting';
export {
  convertNumericToUnit,
  DEFAULT_FONT_SIZE_CLASSES,
  FONT_SIZE_CLASSES,
  FORMATTABLE_TAGS,
  getCSSVariableValue,
  getFontSizeOrClass,
  TEXT_STYLE_CLASSES,
} from './lib/formatting';

export type { Matrix3, Point2 } from './lib/perspective';
export {
  getAffineApproximation,
  getProjective,
  invert,
  multiply,
  transform,
} from './lib/perspective';

export type { ButtonTypeOption } from './lib/button-style';
export {
  BUTTON_SHAPES,
  BUTTON_SIZES,
  BUTTON_TYPES,
  computeButtonClasses,
  getButtonShape,
  getButtonSize,
  getButtonType,
} from './lib/button-style';

export type { BackgroundImageParts } from './lib/image';
export {
  backgroundImageCssToParts,
  backgroundImagePartsToCss,
  getBgImageURLFromURL,
  SUPPORTED_MIMETYPES,
} from './lib/image';

export { checkURL, isAbsoluteURLInCurrentDomain, isImageUrl } from './lib/url';

export { CTGROUPS, CTYPES, ctypeToString } from './lib/content-types';

export type { ResourceWithSequence } from './lib/editor-utils';
export {
  READ,
  resourceSequenceSymbol,
  trackOccurrences,
  trackOccurrencesPair,
  weakMemoize,
  withSequence,
} from './lib/editor-utils';
