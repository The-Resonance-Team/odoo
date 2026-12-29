// Pure port of the color helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/color.js
// (commit 67611077d3ee). Elements are replaced by their class list and
// inline style; getComputedStyle stays with the caller.

import { DEFAULT_PALETTE } from './palette';

export { DEFAULT_PALETTE };

export const COLOR_PALETTE_COMPATIBILITY_COLOR_NAMES = [
  'primary',
  'secondary',
  'alpha',
  'beta',
  'gamma',
  'delta',
  'epsilon',
  'success',
  'info',
  'warning',
  'danger',
];

/** CSS variables whose values the editor may redefine while editing. */
export const EDITOR_COLOR_CSS_VARIABLES = [...COLOR_PALETTE_COMPATIBILITY_COLOR_NAMES];
for (let i = 1; i <= 5; i += 1) {
  EDITOR_COLOR_CSS_VARIABLES.push(`o-color-${i}`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-bg`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-bg-gradient`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-headings`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-text`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-btn-primary`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-btn-primary-text`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-btn-secondary`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-btn-secondary-text`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-btn-primary-border`);
  EDITOR_COLOR_CSS_VARIABLES.push(`o-cc${i}-btn-secondary-border`);
}
for (let i = 100; i <= 900; i += 100) {
  EDITOR_COLOR_CSS_VARIABLES.push(`${i}`);
}
EDITOR_COLOR_CSS_VARIABLES.push(
  'black',
  'black-15',
  'black-25',
  'black-50',
  'black-75',
  'white',
  'white-25',
  'white-50',
  'white-75',
  'white-85',
);

export function isColorCombinationName(name: string | number): boolean {
  const number = Number.parseInt(String(name));
  return !Number.isNaN(number) && number % 100 !== 0;
}

export const TEXT_CLASSES_REGEX =
  /\btext-(primary|secondary|success|danger|warning|info|light|dark|body|muted|white|black|reset|gradient|opacity-\d{1,3}|o-[^\s]+|\d+)\b/;
export const BG_CLASSES_REGEX = /\bbg-[^\s]*\b/;
export const COLOR_COMBINATION_CLASSES_REGEX = /\bo_cc[0-9]+\b/g;

/**
 * \`isColorGradient\` from @web/core/utils/colors (web addon), inlined because
 * html_editor imports it.
 */
export function isColorGradient(value?: string | null): boolean {
  return !!value && value.includes('-gradient(');
}

/** \`hasTextColorClass\` for an element's className. */
export function hasTextColorClass(
  className: string | null | undefined,
  mode: 'color' | 'backgroundColor',
): boolean {
  if (!className) {
    return false;
  }
  const classRegex = mode === 'color' ? TEXT_CLASSES_REGEX : BG_CLASSES_REGEX;
  return classRegex.test(className);
}

export interface ColorNodeLike {
  classList: readonly string[];
  style: {
    color?: string;
    backgroundColor?: string;
    backgroundImage?: string;
  };
}

export interface ColorValue {
  type: 'class' | 'gradient' | 'style';
  value: string;
}

/** \`getColorOrClass\` for a plain class list and style. */
export function getColorOrClass(
  node: ColorNodeLike | null,
  mode: 'color' | 'backgroundColor' = 'color',
): ColorValue | null {
  if (!node) {
    return null;
  }
  const classRegex = mode === 'color' ? TEXT_CLASSES_REGEX : BG_CLASSES_REGEX;
  const colorClass = [...node.classList].find((cls) => classRegex.test(cls));
  if (colorClass) {
    return { type: 'class', value: colorClass };
  }
  if (isColorGradient(node.style.backgroundImage)) {
    const isTextGradient = node.classList.includes('text-gradient');
    if ((mode === 'color' && isTextGradient) || (mode === 'backgroundColor' && !isTextGradient)) {
      return { type: 'gradient', value: node.style.backgroundImage as string };
    }
  }
  const styleValue = mode === 'color' ? node.style.color : node.style.backgroundColor;
  if (styleValue && styleValue !== 'inherit') {
    return { type: 'style', value: styleValue };
  }
  return null;
}
