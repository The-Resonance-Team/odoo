// Pure port of the SVG shape color helpers.
// Source: odoo-old/addons/html_editor/controllers/svg_utils.py:21-63
// (commit 67611077d3ee). Reading asset bundles, opening shape files and
// compositing images stay with the caller.

import { DEFAULT_PALETTE } from './palette';

const HEX_COLOR = /^#[0-9A-F]{6,8}$/i;
const RGBA_COLOR = /^rgba?\(\d{1,3}, ?\d{1,3}, ?\d{1,3}(?:, ?[0-9.]{1,4})?\)$/i;
const PALETTE_KEY = /^c([1-5])$/;
const PALETTE_REFERENCE = /^o-color-([1-5])$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True when the value is a plain hex or rgb(a) color (no CSS injection). */
export function isValidCssColor(value: string): boolean {
  const compact = value.replace(/ /g, '');
  return HEX_COLOR.test(compact) || RGBA_COLOR.test(compact);
}

export interface SvgUserColor {
  color: string;
  paletteNumber: string;
}

export interface ParsedSvgOptions {
  userColors: SvgUserColor[];
  svgOptions: Record<string, string>;
}

/**
 * The pure part of `update_svg_colors`: split `c1`..`c5` palette overrides
 * from the other svg options and validate every color. An `o-color-N`
 * reference is resolved through the callback (the asset bundle CSS is the
 * caller's); anything else invalid throws.
 */
export function parseSvgColorOptions(
  options: Record<string, string>,
  resolveCssVariable: (variable: string) => string | null = () => null,
): ParsedSvgOptions {
  const userColors: SvgUserColor[] = [];
  const svgOptions: Record<string, string> = {};
  for (const [key, value] of Object.entries(options)) {
    const paletteMatch = PALETTE_KEY.exec(key);
    if (!paletteMatch) {
      svgOptions[key] = value;
      continue;
    }
    let cssColorValue = value;
    if (!isValidCssColor(cssColorValue)) {
      if (!PALETTE_REFERENCE.test(cssColorValue)) {
        throw new Error(`Invalid color value: ${value}`);
      }
      const resolved = resolveCssVariable(cssColorValue);
      if (!resolved) {
        throw new Error(`Cannot resolve CSS variable: ${cssColorValue}`);
      }
      cssColorValue = resolved;
    }
    userColors.push({ color: cssColorValue, paletteNumber: paletteMatch[1] });
  }
  return { userColors, svgOptions };
}

/** Map each overridden default palette color to the user's color. */
export function svgColorMapping(userColors: readonly SvgUserColor[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const { color, paletteNumber } of userColors) {
    mapping[DEFAULT_PALETTE[paletteNumber]] = color;
  }
  return mapping;
}

/** Replace every palette color in the svg, case-insensitively. */
export function substituteSvgColors(svg: string, colorMapping: Record<string, string>): string {
  const colors = Object.keys(colorMapping);
  if (!colors.length) {
    return svg;
  }
  const regex = new RegExp(colors.map((color) => `(${escapeRegExp(color)})`).join('|'), 'gi');
  return svg.replace(regex, (match) => {
    const upper = match.toUpperCase();
    for (const [color, replacement] of Object.entries(colorMapping)) {
      if (color.toUpperCase() === upper) {
        return replacement;
      }
    }
    return match;
  });
}

/**
 * `update_svg_colors`: returns the recolored svg and the remaining options.
 */
export function updateSvgColors(
  options: Record<string, string>,
  svg: string,
  resolveCssVariable: (variable: string) => string | null = () => null,
): { svg: string; svgOptions: Record<string, string> } {
  const { userColors, svgOptions } = parseSvgColorOptions(options, resolveCssVariable);
  return { svg: substituteSvgColors(svg, svgColorMapping(userColors)), svgOptions };
}
