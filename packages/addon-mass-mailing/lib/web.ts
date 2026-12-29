// Pure ports of the mass_mailing JavaScript helpers.
// Source: odoo-old/addons/mass_mailing/static/src/
//   iframe/mass_mailing_iframe_utils.js GOOGLE_FONTS and the font URL :5-69
//   views/format_utils.js formatFullRangePercentage :4-13
// and odoo-old/addons/web/static/src/core/utils/numbers.js
//   roundPrecision :40-107, roundDecimals :119-127, formatFixedDecimals :109-114,
//   insertThousandsSep :145-152, formatFloat :229-271.
// Browser services (loadCSS, iframes, the localization registry) stay with
// the caller; l10n defaults are explicit options here.

/** Google fonts offered by the mailing editor (mass_mailing_iframe_utils.js:5-40). */
export const GOOGLE_FONTS: Readonly<Record<string, string>> = {
  Aleo: 'Aleo,Georgia,serif',
  Anton: 'Anton,Arial,sans-serif',
  'Barlow Condensed': 'Barlow Condensed,Arial,sans-serif',
  Cabin: 'Cabin,Arial,sans-serif',
  Catamaran: 'Catamaran,Arial,sans-serif',
  Comfortaa: 'Comfortaa,Arial,sans-serif',
  'DM Sans': 'DM Sans,Arial,sans-serif',
  Dosis: 'Dosis,Arial,sans-serif',
  Epilogue: 'Epilogue,Arial,sans-serif',
  'Fira Sans': 'Fira Sans,Arial,sans-serif',
  Inter: 'Inter,Arial,sans-serif',
  'Josefin Sans': 'Josefin Sans,Arial,sans-serif',
  Karla: 'Karla,Arial,sans-serif',
  'Lucida Sans': 'Lucida Sans,Arial,sans-serif',
  Lato: 'Lato,Arial,sans-serif',
  Manrope: 'Manrope,Arial,sans-serif',
  Merriweather: 'Merriweather,Georgia,serif',
  Montserrat: 'Montserrat,Arial,sans-serif',
  Mukta: 'Mukta,Arial,sans-serif',
  Mulish: 'Mulish,Arial,sans-serif',
  'Noto Sans': 'Noto Sans,Arial,sans-serif',
  Nunito: 'Nunito,Arial,sans-serif',
  'Open Sans': 'Open Sans,Arial,sans-serif',
  Oswald: 'Oswald,Arial,sans-serif',
  'Palatino Linotype': 'Palatino Linotype,Georgia,serif',
  'Playfair Display': 'Playfair Display,Georgia,serif',
  Poppins: 'Poppins,Arial,sans-serif',
  Quicksand: 'Quicksand,Arial,sans-serif',
  Raleway: 'Raleway,Arial,sans-serif',
  Roboto: 'Roboto,Arial,sans-serif',
  Rubik: 'Rubik,Arial,sans-serif',
  Signika: 'Signika,Arial,sans-serif',
  'Source Sans Pro': 'Source Sans Pro,Arial,sans-serif',
  'Space Mono': 'Space Mono,Courier New,monospace',
  Ubuntu: 'Ubuntu,Arial,sans-serif',
};

/** The font stylesheet URL built by `loadGoogleFonts` (mass_mailing_iframe_utils.js:52-62). */
export function googleFontsUrl(fonts: Readonly<Record<string, string>> = GOOGLE_FONTS): string {
  return (
    'https://fonts.googleapis.com/css2?' +
    Object.keys(fonts)
      .map((font) => `family=${encodeURIComponent(font)}`)
      .join('&') +
    '&display=swap'
  );
}

/**
 * `preprocessFilterDomains` (mass_mailing_html_field.js:498-514): the t-if of a
 * `data-filter-domain` element, or 'false' when the JSON is not a domain.
 * `domainToString` is the caller's Domain.toString.
 */
export function computeFilterDomainTif(
  filterDomainJson: string,
  domainToString: (parsed: unknown) => string,
): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(filterDomainJson);
  } catch {
    return 'false';
  }
  return `object.filtered_domain(${domainToString(parsed)})`;
}

export interface FloatFormatOptions {
  readonly digits?: readonly [number, number];
  readonly minDigits?: number;
  readonly trailingZeros?: boolean;
  readonly thousandsSep?: string;
  readonly decimalPoint?: string;
  readonly grouping?: readonly number[];
  readonly field?: { readonly digits?: readonly [number, number] };
}

/** web numbers.js roundPrecision (40-107), HALF-UP only. */
export function roundPrecision(value: number, precision: number): number {
  if (!value) {
    return 0;
  }
  if (!precision || precision < 0) {
    precision = 1;
  }
  let roundingFactor = precision;
  let normalize = (val: number): number => val / roundingFactor;
  let denormalize = (val: number): number => val * roundingFactor;
  if (roundingFactor < 1) {
    roundingFactor = 1 / roundingFactor;
    [normalize, denormalize] = [denormalize, normalize];
  }
  const normalizedValue = normalize(value);
  const sign = Math.sign(normalizedValue);
  const epsilonMagnitude = Math.log2(Math.abs(normalizedValue));
  const epsilon = 2 ** (epsilonMagnitude - 50);
  return denormalize(Math.round(normalizedValue + sign * epsilon));
}

/** web numbers.js roundDecimals (119-127). */
export function roundDecimals(value: number, decimals: number): number {
  return roundPrecision(value, Number.parseFloat(`1e${-decimals}`));
}

/** web numbers.js formatFixedDecimals (109-114). */
export function formatFixedDecimals(value: number, decimals: number): string {
  const rounded = roundDecimals(value, decimals);
  const [intPart, decPart = ''] = rounded.toString().split('.');
  const paddedDecimals = decPart.padEnd(decimals, '0').slice(0, decimals);
  return decimals === 0 ? intPart : `${intPart}.${paddedDecimals}`;
}

/** web numbers.js insertThousandsSep (145-152); grouping [] inserts nothing. */
export function insertThousandsSep(
  number: string,
  thousandsSep = ',',
  grouping: readonly number[] = [],
): string {
  const negative = number[0] === '-';
  const digits = negative ? number.slice(1) : number;
  if (grouping.length === 0) {
    return number;
  }
  let result = '';
  let index = digits.length;
  let groupIndex = 0;
  while (index > 0) {
    const size = grouping[Math.min(groupIndex, grouping.length - 1)] || 3;
    const start = Math.max(0, index - size);
    result = digits.slice(start, index) + (result ? thousandsSep + result : '');
    index = start;
    groupIndex += 1;
  }
  return (negative ? '-' : '') + result;
}

/**
 * web numbers.js formatFloat (229-271) for the non-human-readable path.
 * The localization defaults are explicit options; `humanReadable` is not
 * ported (gap).
 */
export function formatFloat(value: number, options: FloatFormatOptions = {}): string {
  const digits = options.digits ?? options.field?.digits;
  let precision: number;
  if (digits && digits[1] !== undefined) {
    precision = digits[1];
  } else if (options.minDigits) {
    precision = 6;
  } else {
    precision = 2;
  }
  const intDigitsCount = value !== 0 ? Math.floor(Math.log10(Math.abs(value))) + 1 : 1;
  const maxDecDigits = Math.max(14 - intDigitsCount, 0);
  precision = Math.min(precision, maxDecDigits);
  const minPrecision = options.minDigits || precision;
  if (value === 0 || roundDecimals(value, precision) === 0) {
    value = 0;
  }
  const thousandsSep = options.thousandsSep ?? ',';
  const decimalPoint = options.decimalPoint ?? '.';
  const formatted = formatFixedDecimals(value, precision).split('.');
  formatted[0] = insertThousandsSep(formatted[0], thousandsSep, options.grouping ?? []);
  if (formatted[1]) {
    formatted[1] = formatted[1].replace(/0+$/, '');
    if (options.trailingZeros !== false) {
      formatted[1] = formatted[1].padEnd(minPrecision, '0');
    }
  }
  return formatted[1] ? formatted.join(decimalPoint) : formatted[0];
}

/**
 * `formatFullRangePercentage` (format_utils.js:4-13): format with the field
 * digits, then append '%' unless `noSymbol`.
 */
export function formatFullRangePercentage(
  value: number | false | null | undefined,
  options: FloatFormatOptions & { noSymbol?: boolean } = {},
): string {
  const resolved = value || 0;
  const merged = { trailingZeros: false, thousandsSep: '', ...options };
  if (!merged.digits && merged.field) {
    merged.digits = merged.field.digits;
  }
  const formatted = formatFloat(resolved, merged);
  return `${formatted}${merged.noSymbol ? '' : '%'}`;
}
