// Pure port of the formatting helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/formatting.js
// (commit 67611077d3ee). The DOM and computed styles stay with the caller.

export const FONT_SIZE_CLASSES = [
  'display-1-fs',
  'display-2-fs',
  'display-3-fs',
  'display-4-fs',
  'h1-fs',
  'h2-fs',
  'h3-fs',
  'h4-fs',
  'h5-fs',
  'h6-fs',
  'base-fs',
  'small',
  'o_small-fs',
];

export const TEXT_STYLE_CLASSES = ['display-1', 'display-2', 'display-3', 'display-4', 'lead'];

export const DEFAULT_FONT_SIZE_CLASSES = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'o_default_font_size',
];

export const FORMATTABLE_TAGS = ['SPAN', 'FONT', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'CODE'];

export type HtmlStyleLike = Record<string, string>;

/**
 * Key-value mapping to list converters from unit A to unit B ('$1-$2'), as
 * in the Odoo source. -1 means "not implemented, ignored".
 */
const CSS_UNITS_CONVERSION: Record<string, (htmlStyle: HtmlStyleLike) => number> = {
  's-ms': () => 1000,
  'ms-s': () => 0.001,
  'rem-px': (htmlStyle) => Number.parseFloat(htmlStyle['font-size']),
  'px-rem': (htmlStyle) => 1 / Number.parseFloat(htmlStyle['font-size']),
  '%-px': () => -1,
  'px-%': () => -1,
};

/** Convert a numeric CSS value from one unit to another. */
export function convertNumericToUnit(
  value: number,
  unitFrom: string,
  unitTo: string,
  htmlStyle: HtmlStyleLike = {},
): number {
  if (Math.abs(value) < Number.EPSILON || unitFrom === unitTo) {
    return value;
  }
  const converter = CSS_UNITS_CONVERSION[`${unitFrom}-${unitTo}`];
  if (converter === undefined) {
    throw new Error(`Cannot convert '${unitFrom}' units into '${unitTo}' units !`);
  }
  return value * converter(htmlStyle);
}

/**
 * \`getCSSVariableValue\` for a CSS variable map: accepts 'var(--name)',
 * '--name' or 'name' and returns the trimmed value, normalized quotes.
 */
export function getCSSVariableValue(
  key: string,
  variables: { getPropertyValue(name: string): string },
): string {
  if (!key) {
    return '';
  }
  if (key.startsWith('var(--')) {
    key = key.substring(6, key.length - 1);
  } else if (key.startsWith('--')) {
    key = key.substring(2);
  }
  const value = variables.getPropertyValue(`--${key}`).trim();
  return value.replace(/"/g, "'");
}

/** \`getFontSizeOrClass\` for an inline font-size and a class list. */
export function getFontSizeOrClass(
  fontSize: string | null | undefined,
  classList: readonly string[],
): { type: 'font-size' | 'class'; value: string } | null {
  if (fontSize) {
    return { type: 'font-size', value: fontSize };
  }
  const fontSizeClass = FONT_SIZE_CLASSES.find((cls) => classList.includes(cls));
  if (fontSizeClass) {
    return { type: 'class', value: fontSizeClass };
  }
  return null;
}
