// Port of the floor-plan textures
// (odoo-old/addons/pos_restaurant/static/src/app/services/floor_plan/utils/floor_texture.js
// and the STATIC_IMG_BASE_URL of utils.js). Only the identifiers and CSS strings
// are data; loading the images stays with the caller.

export const STATIC_IMG_BASE_URL = '/pos_restaurant/static/floor_plan';

export const FLOOR_TEXTURE_PREFIX = 'texture-';

export interface FloorTexture {
  readonly id: string;
  readonly css: string;
  readonly previewCss: string;
}

const URL = STATIC_IMG_BASE_URL;

// The trailing semicolons are kept exactly as the source strings have them.
export const FLOOR_TEXTURE: readonly FloorTexture[] = [
  {
    id: FLOOR_TEXTURE_PREFIX + 'wood-h',
    css: "background-image:url('" + URL + "/wood-h.jpg');",
    previewCss: "background-image:url('" + URL + "/wood-hp.png');",
  },
  {
    id: FLOOR_TEXTURE_PREFIX + 'wood-v',
    css: "background-image:url('" + URL + "/wood-v.jpg')",
    previewCss: "background-image:url('" + URL + "/wood-vp.png')",
  },
  {
    id: FLOOR_TEXTURE_PREFIX + 'tile-2',
    css: "background-image:url('" + URL + "/tile-2.jpg')",
    previewCss: "background-image:url('" + URL + "/tile-2p.jpg')",
  },
  {
    id: FLOOR_TEXTURE_PREFIX + 'tile-3',
    css: "background-image:url('" + URL + "/tile-3.jpg')",
    previewCss: "background-image:url('" + URL + "/tile-3p.jpg')",
  },
  {
    id: FLOOR_TEXTURE_PREFIX + 'tile-1',
    css: "background-image:url('" + URL + "/tile-1.jpg')",
    previewCss: "background-image:url('" + URL + "/tile-1p.png')",
  },
];

/** True when the id names one of the bundled floor textures. */
export function isFloorTextureId(id: string | null | undefined): boolean {
  return id?.startsWith(FLOOR_TEXTURE_PREFIX) ?? false;
}

/** The CSS background rule for a texture id, undefined for an unknown id. */
export function getFloorTextureCss(id: string): string | undefined {
  return FLOOR_TEXTURE.find((c) => c.id === id)?.css;
}
