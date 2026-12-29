import { describe, expect, test } from 'bun:test';

import { getColorInfo, getColorRGBA, getColors, getColorSet } from '../index';

// Odoo source: floor_plan/utils/colors.js of pos_restaurant.

describe('getColorSet', () => {
  test('the eleven named colors', () => {
    expect(Object.keys(getColorSet())).toEqual([
      'black',
      'green',
      'blue',
      'red',
      'orange',
      'yellow',
      'purple',
      'grey',
      'lightGrey',
      'turquoise',
      'white',
    ]);
  });
});

describe('getColors', () => {
  test('maps every named color to its rgba string', () => {
    const colors = getColors();
    expect(colors).toHaveLength(11);
    expect(colors[0]).toEqual({ key: 'black', value: 'rgba(20,20,20,1)' });
  });
});

describe('getColorRGBA', () => {
  test('named colors', () => {
    expect(getColorRGBA('green')).toBe('rgba(60,160,90,1)');
    expect(getColorRGBA('green', 0.3)).toBe('rgba(60,160,90,0.3)');
  });

  test('defaults to black', () => {
    expect(getColorRGBA()).toBe('rgba(20,20,20,1)');
    expect(getColorRGBA('unknown-color')).toBe('rgba(20,20,20,1)');
  });

  test('three, four, six and eight digit hex colors', () => {
    expect(getColorRGBA('#fff')).toBe('rgba(255,255,255,1)');
    // The parsed alpha is kept in the cache but getColorRGBA uses its own alpha argument.
    expect(getColorRGBA('#abcd')).toBe('rgba(170,187,204,1)');
    expect(getColorRGBA('#123456')).toBe('rgba(18,52,86,1)');
    expect(getColorRGBA('#12345678')).toBe('rgba(18,52,86,1)');
  });

  test('invalid hex lengths fall back to black', () => {
    expect(getColorRGBA('#12345')).toBe('rgba(20,20,20,1)');
  });

  test('rgb and rgba strings', () => {
    expect(getColorRGBA('rgb(1, 2, 3)')).toBe('rgba(1,2,3,1)');
    expect(getColorRGBA('rgba(1, 2, 3, 0.5)')).toBe('rgba(1,2,3,1)');
  });

  test('named colors are looked up before lowercasing only', () => {
    expect(getColorRGBA('  green  ')).toBe('rgba(60,160,90,1)');
    // The source does not retry the named map after lowercasing, so GREEN is black.
    expect(getColorRGBA('  GREEN  ')).toBe('rgba(20,20,20,1)');
  });
});

describe('getColorInfo', () => {
  test('rgb, rgba and the dark contrast decision', () => {
    expect(getColorInfo('black', 1)).toEqual({
      rgb: 'rgb(20,20,20)',
      rgba: 'rgba(20,20,20,1)',
      isDark: true,
    });
    expect(getColorInfo('white', 0.5)).toEqual({
      rgb: 'rgb(249,250,251)',
      rgba: 'rgba(249,250,251,0.5)',
      isDark: false,
    });
    expect(getColorInfo('green').isDark).toBe(false);
  });

  test('the contrast threshold is a perceived luminance of 64', () => {
    // (65*299 + 0*587 + 0*114) / 1000 = 19.4 -> dark
    expect(getColorInfo('rgb(65,0,0)').isDark).toBe(true);
    // (215*299)/1000 = 64.285 -> not dark
    expect(getColorInfo('rgb(215,0,0)').isDark).toBe(false);
    // exactly 64 -> dark
    expect(getColorInfo('rgb(214,0,0)').isDark).toBe(true);
  });
});
