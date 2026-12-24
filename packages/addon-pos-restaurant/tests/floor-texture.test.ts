import { describe, expect, test } from 'bun:test';

import {
  FLOOR_TEXTURE,
  FLOOR_TEXTURE_PREFIX,
  getFloorTextureCss,
  isFloorTextureId,
  STATIC_IMG_BASE_URL,
} from '../index';

// Odoo source: floor_plan/utils/floor_texture.js of pos_restaurant.

describe('floor textures', () => {
  test('the five bundled textures in order', () => {
    expect(STATIC_IMG_BASE_URL).toBe('/pos_restaurant/static/floor_plan');
    expect(FLOOR_TEXTURE.map((texture) => texture.id)).toEqual([
      'texture-wood-h',
      'texture-wood-v',
      'texture-tile-2',
      'texture-tile-3',
      'texture-tile-1',
    ]);
  });

  test('the source CSS strings are kept verbatim', () => {
    expect(getFloorTextureCss('texture-wood-h')).toBe(
      "background-image:url('/pos_restaurant/static/floor_plan/wood-h.jpg');",
    );
    expect(getFloorTextureCss('texture-tile-1')).toBe(
      "background-image:url('/pos_restaurant/static/floor_plan/tile-1.jpg')",
    );
  });

  test('unknown ids have no CSS', () => {
    expect(getFloorTextureCss('texture-unknown')).toBeUndefined();
  });

  test('isFloorTextureId checks the prefix', () => {
    expect(FLOOR_TEXTURE_PREFIX).toBe('texture-');
    expect(isFloorTextureId('texture-wood-h')).toBe(true);
    expect(isFloorTextureId('wood-h')).toBe(false);
    expect(isFloorTextureId(undefined)).toBe(false);
    expect(isFloorTextureId(null)).toBe(false);
  });
});
