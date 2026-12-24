import { describe, expect, test } from 'bun:test';

import {
  computeFilterDomainTif,
  formatFixedDecimals,
  formatFloat,
  formatFullRangePercentage,
  GOOGLE_FONTS,
  googleFontsUrl,
  insertThousandsSep,
  roundDecimals,
} from '../index';

describe('mass_mailing_iframe_utils.js fonts', () => {
  test('the font URL joins every family', () => {
    expect(Object.keys(GOOGLE_FONTS)).toContain('Noto Sans');
    expect(googleFontsUrl()).toBe(
      'https://fonts.googleapis.com/css2?' +
        Object.keys(GOOGLE_FONTS)
          .map((font) => `family=${encodeURIComponent(font)}`)
          .join('&') +
        '&display=swap',
    );
    expect(googleFontsUrl()).toContain('family=Noto%20Sans');
    expect(googleFontsUrl({ 'DM Sans': 'DM Sans' })).toBe(
      'https://fonts.googleapis.com/css2?family=DM%20Sans&display=swap',
    );
  });
});

describe('format_utils.js formatFullRangePercentage (4-13)', () => {
  test('uses the field digits and appends the percent sign', () => {
    expect(formatFullRangePercentage(66.666666, { field: { digits: [16, 2] } })).toBe('66.67%');
    expect(formatFullRangePercentage(0.5)).toBe('0.5%');
    expect(formatFullRangePercentage(null)).toBe('0%');
  });

  test('explicit digits, noSymbol and trailing zeros', () => {
    expect(formatFullRangePercentage(50, { digits: [16, 2], noSymbol: true })).toBe('50');
    expect(formatFullRangePercentage(50, { digits: [16, 2], trailingZeros: true })).toBe('50.00%');
  });
});

describe('web numbers.js float formatting', () => {
  test('roundDecimals corrects binary ties', () => {
    expect(roundDecimals(2.675, 2)).toBe(2.68);
    expect(roundDecimals(66.666666, 2)).toBe(66.67);
  });

  test('formatFixedDecimals pads to the requested digits', () => {
    expect(formatFixedDecimals(1.5, 2)).toBe('1.50');
    expect(formatFixedDecimals(1, 0)).toBe('1');
  });

  test('insertThousandsSep applies the grouping', () => {
    expect(insertThousandsSep('1234567', ',', [3])).toBe('1,234,567');
    expect(insertThousandsSep('1234567')).toBe('1234567');
    expect(insertThousandsSep('-1234', ' ', [3])).toBe('-1 234');
  });

  test('formatFloat trims trailing zeros unless asked to keep them', () => {
    // grouping is the caller's localization, like Odoo's l10n service.
    expect(formatFloat(1234.5, { digits: [16, 2], thousandsSep: ',', grouping: [3] })).toBe(
      '1,234.50',
    );
    expect(
      formatFloat(1234.5, {
        digits: [16, 2],
        thousandsSep: ',',
        grouping: [3],
        trailingZeros: false,
      }),
    ).toBe('1,234.5');
    expect(formatFloat(0.5, { digits: [16, 4] })).toBe('0.5000');
    expect(formatFloat(0.5, { digits: [16, 4], trailingZeros: false })).toBe('0.5');
  });
});

describe('preprocessFilterDomains (mass_mailing_html_field.js:498-514)', () => {
  const domainToString = (): string => "['id', 'in', [1, 2]]";

  test('a valid JSON domain becomes a filtered_domain t-if', () => {
    expect(computeFilterDomainTif('[["id", "in", [1, 2]]]', domainToString)).toBe(
      "object.filtered_domain(['id', 'in', [1, 2]])",
    );
  });

  test('invalid JSON disables the element', () => {
    expect(computeFilterDomainTif('not json', domainToString)).toBe('false');
  });
});
