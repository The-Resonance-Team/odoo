import { describe, expect, test } from 'bun:test';

import {
  POSITION_COLUMN_COUNTRY_CODES,
  positionColumnSettingVisible,
  showsPositionColumn,
} from '../index';

describe('showsPositionColumn', () => {
  test('the boolean value, with the False default (res_company.py:4-8)', () => {
    expect(showsPositionColumn(true)).toBe(true);
    expect(showsPositionColumn(false)).toBe(false);
    expect(showsPositionColumn(null)).toBe(false);
    expect(showsPositionColumn(undefined)).toBe(false);
  });
});

describe('positionColumnSettingVisible', () => {
  test('only German, Austrian and Swiss companies see the setting (res_config_settings_views.xml:10-11)', () => {
    for (const code of POSITION_COLUMN_COUNTRY_CODES) {
      expect(positionColumnSettingVisible(code)).toBe(true);
    }
    expect(positionColumnSettingVisible('FR')).toBe(false);
    expect(positionColumnSettingVisible('de')).toBe(false);
    expect(positionColumnSettingVisible(null)).toBe(false);
  });
});
