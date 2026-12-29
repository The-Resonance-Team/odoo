// Port of the floor-plan color helpers
// (odoo-old/addons/pos_restaurant/static/src/app/services/floor_plan/utils/colors.js).
// CSS values like '#abc', 'rgba(1,2,3,0.5)' or a named key are parsed into an
// RGB(A) tuple; unknown values fall back to black, exactly like the source.

export type Rgba = [red: number, green: number, blue: number, alpha: number];

const COLORS: Readonly<Record<string, readonly [number, number, number]>> = {
  black: [20, 20, 20],
  green: [60, 160, 90],
  blue: [30, 130, 210],
  red: [220, 80, 90],
  orange: [250, 170, 60],
  yellow: [245, 205, 80],
  purple: [150, 100, 220],
  grey: [120, 130, 140],
  lightGrey: [200, 205, 210],
  turquoise: [40, 180, 200],
  white: [249, 250, 251],
};

/** Named colors of the floor-plan editor. */
export function getColorSet(): Readonly<Record<string, readonly [number, number, number]>> {
  return COLORS;
}

export interface ColorChoice {
  readonly key: string;
  readonly value: string;
}

/** The palette as `{key, value}` entries, `value` being the rgba() string. */
export function getColors(): ColorChoice[] {
  return Object.keys(getColorSet()).map((key) => ({
    key,
    value: getColorRGBA(key),
  }));
}

function parseHexColor(value: string): Rgba | null {
  if (!value.startsWith('#')) {
    return null;
  }
  let hex = value.slice(1);
  if (hex.length === 3) {
    hex =
      hex
        .split('')
        .map((c) => c + c)
        .join('') + 'ff';
  } else if (hex.length === 4) {
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  } else if (hex.length === 6) {
    hex = hex + 'ff';
  }
  if (hex.length !== 8) {
    return null;
  }

  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const a = parseInt(hex.slice(6, 8), 16) / 255;
  return [r, g, b, a];
}

function parseRgb(value: string): Rgba | null {
  const rgbMatch = value.match(/rgba?\s*\(\s*([^)]+)\)/);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(',').map((s) => s.trim());
    const r = parseInt(parts[0], 10);
    const g = parseInt(parts[1], 10);
    const b = parseInt(parts[2], 10);
    const a = parts[3] !== undefined ? parseFloat(parts[3]) : 1;
    return [r, g, b, a];
  }
  return null;
}

const colorCache = new Map<string, Rgba>();
const contrastCache = new Map<string, boolean>();

function getRgbArray(value: string): Rgba {
  let color = value.trim();
  const colorSet = getColorSet();
  const named = colorSet[color];
  if (named) {
    return [named[0], named[1], named[2], 1];
  }
  color = color.toLowerCase();
  const cached = colorCache.get(color);
  if (cached) {
    return cached;
  }
  const parsed = parseHexColor(color) || parseRgb(color) || [...colorSet.black, 1];
  colorCache.set(color, parsed);
  return parsed;
}

/** `rgba(r,g,b,alpha)` for a palette key, hex or rgb(a) value (default black). */
export function getColorRGBA(value = 'black', alpha = 1): string {
  const rgb = getRgbArray(value);
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

export interface ColorInfo {
  readonly rgb: string;
  readonly rgba: string;
  readonly isDark: boolean;
}

function isColorDark(r: number, g: number, b: number): boolean {
  return (r * 299 + g * 587 + b * 114) / 1000 <= 64;
}

/**
 * The base color plus the contrast decision used to pick the text color:
 * `isDark` is true for a perceived luminance at or below 64.
 */
export function getColorInfo(value: string, alpha = 1): ColorInfo {
  const rgb = getRgbArray(value);
  const [r, g, b] = rgb;
  let isDark: boolean;
  if (!contrastCache.has(value)) {
    isDark = isColorDark(r, g, b);
    contrastCache.set(value, isDark);
  } else {
    isDark = contrastCache.get(value) as boolean;
  }
  return {
    rgb: `rgb(${r},${g},${b})`,
    rgba: `rgba(${r},${g},${b},${alpha})`,
    isDark,
  };
}
