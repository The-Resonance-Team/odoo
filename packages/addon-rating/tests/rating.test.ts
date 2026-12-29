import { describe, expect, test } from 'bun:test';

import {
  RATING_RANGE_ERROR,
  RATING_STORE_FIELDS,
  checkRatingRange,
  classifyByModel,
  computeParentRef,
  computeParentResName,
  computeRatingImageUrl,
  computeRatingText,
  computeResName,
  computeResourceRef,
  defaultAccessToken,
  findParentData,
  getRatingImageFilename,
  openRatedObjectAction,
  planRatedOn,
  resetRatingValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/models/rating.py
//   _default_access_token :16-18, res_name :77-84, resource_ref :86-93,
//   parent_ref :95-102, parent_res_name :104-112, image filename :114-116,
//   image URL :118-130, rating_text :132-135, _rating_range :73,
//   create/write rated_on :141-158, _find_parent_data :165-179,
//   reset :185-191, action_open_rated_object :193-200,
//   _classify_by_model :202-222.

describe('computeResName', () => {
  test('uses the record display name', () => {
    expect(computeResName({ resModel: 'res.partner', resId: 7, displayName: 'Azure' })).toBe(
      'Azure',
    );
  });

  test('falls back to model/id when the display name is empty', () => {
    expect(computeResName({ resModel: 'res.partner', resId: 7, displayName: '' })).toBe(
      'res.partner/7',
    );
    expect(computeResName({ resModel: 'res.partner', resId: 7 })).toBe('res.partner/7');
  });

  test('renders the falsy values like the Odoo f-string', () => {
    expect(computeResName({ resModel: 'res.partner', resId: 0 })).toBe('res.partner/0');
    expect(computeResName({})).toBe('False/False');
  });
});

describe('computeResourceRef', () => {
  test('builds model,id when the model is in the environment', () => {
    expect(computeResourceRef({ resModel: 'res.partner', resId: 7, modelInEnv: true })).toBe(
      'res.partner,7',
    );
    expect(computeResourceRef({ resModel: 'res.partner', resId: 0, modelInEnv: true })).toBe(
      'res.partner,0',
    );
    expect(computeResourceRef({ resModel: 'res.partner', resId: null, modelInEnv: true })).toBe(
      'res.partner,0',
    );
  });

  test('is empty without a model or outside the environment', () => {
    expect(computeResourceRef({ resModel: 'res.partner', resId: 7, modelInEnv: false })).toBeNull();
    expect(computeResourceRef({ resId: 7, modelInEnv: true })).toBeNull();
  });
});

describe('computeParentRef', () => {
  test('same decision on the parent fields', () => {
    expect(
      computeParentRef({ parentResModel: 'res.partner', parentResId: 3, modelInEnv: true }),
    ).toBe('res.partner,3');
    expect(
      computeParentRef({ parentResModel: 'res.partner', parentResId: null, modelInEnv: true }),
    ).toBe('res.partner,0');
    expect(computeParentRef({ parentResModel: 'res.partner', modelInEnv: false })).toBeNull();
  });
});

describe('computeParentResName', () => {
  test('parent display name with the model/id fallback', () => {
    expect(
      computeParentResName({
        parentResModel: 'res.partner',
        parentResId: 7,
        parentDisplayName: 'Azure',
      }),
    ).toBe('Azure');
    expect(
      computeParentResName({
        parentResModel: 'res.partner',
        parentResId: 7,
        parentDisplayName: '',
      }),
    ).toBe('res.partner/7');
  });

  test('is empty when the parent is not set', () => {
    expect(computeParentResName({})).toBeNull();
    expect(computeParentResName({ parentResModel: 'res.partner' })).toBeNull();
    expect(computeParentResName({ parentResId: 7 })).toBeNull();
  });
});

describe('RATING_STORE_FIELDS', () => {
  test('is the mail UI field list', () => {
    expect(RATING_STORE_FIELDS).toEqual(['rating', 'rating_image_url', 'rating_text']);
  });
});

describe('image filename and URL', () => {
  test('uses the 0-1-3-5 threshold', () => {
    expect(getRatingImageFilename(5)).toBe('rating_5.png');
    expect(getRatingImageFilename(4)).toBe('rating_5.png');
    expect(getRatingImageFilename(3)).toBe('rating_3.png');
    expect(getRatingImageFilename(1)).toBe('rating_1.png');
    expect(getRatingImageFilename(0)).toBe('rating_0.png');
    expect(computeRatingImageUrl(4)).toBe('/rating/static/src/img/rating_5.png');
  });
});

describe('computeRatingText', () => {
  test('maps the value to the selection', () => {
    expect(computeRatingText(5)).toBe('top');
    expect(computeRatingText(3)).toBe('ok');
    expect(computeRatingText(1)).toBe('ko');
    expect(computeRatingText(0)).toBe('none');
  });
});

describe('checkRatingRange', () => {
  test('accepts 0 through 5', () => {
    expect(checkRatingRange(0)).toBeNull();
    expect(checkRatingRange(2.5)).toBeNull();
    expect(checkRatingRange(5)).toBeNull();
  });

  test('returns the constraint message outside', () => {
    expect(checkRatingRange(-1)).toBe(RATING_RANGE_ERROR);
    expect(checkRatingRange(6)).toBe(RATING_RANGE_ERROR);
    expect(RATING_RANGE_ERROR).toBe('Rating should be between 0 and 5');
  });
});

describe('findParentData', () => {
  test('copies the parent model id and id when the parent field is set', () => {
    expect(
      findParentData({
        hasRatingParentFieldName: true,
        parentFieldName: 'parent_id',
        parentResModelId: 12,
        parentResId: 3,
      }),
    ).toEqual({ parentResModelId: 12, parentResId: 3 });
  });

  test('is empty without the hook or the field', () => {
    expect(
      findParentData({ hasRatingParentFieldName: false, parentFieldName: 'parent_id' }),
    ).toEqual({ parentResModelId: null, parentResId: null });
    expect(findParentData({ hasRatingParentFieldName: true, parentFieldName: null })).toEqual({
      parentResModelId: null,
      parentResId: null,
    });
    expect(
      findParentData({ hasRatingParentFieldName: true, parentFieldName: 'parent_id' }),
    ).toEqual({ parentResModelId: null, parentResId: null });
  });
});

describe('planRatedOn', () => {
  test('stamps ratedOn when rating or feedback is written', () => {
    expect(planRatedOn({ rating: 5 }, '2026-01-01 10:00:00')).toEqual({
      rating: 5,
      ratedOn: '2026-01-01 10:00:00',
    });
    expect(planRatedOn({ feedback: 'Nice' }, '2026-01-01 10:00:00')).toEqual({
      feedback: 'Nice',
      ratedOn: '2026-01-01 10:00:00',
    });
  });

  test('leaves other values untouched', () => {
    expect(planRatedOn({ consumed: true }, '2026-01-01 10:00:00')).toEqual({ consumed: true });
  });
});

describe('resetRatingValues', () => {
  test('clears the rating with a fresh token', () => {
    expect(resetRatingValues('token')).toEqual({
      rating: 0,
      accessToken: 'token',
      feedback: null,
      consumed: false,
    });
  });
});

describe('openRatedObjectAction', () => {
  test('returns the form action of the rated record', () => {
    expect(openRatedObjectAction('res.partner', 7)).toEqual({
      type: 'ir.actions.act_window',
      resModel: 'res.partner',
      resId: 7,
      views: [[false, 'form']],
    });
  });
});

describe('classifyByModel', () => {
  test('groups valid ratings by model and keeps the order', () => {
    const ratings = [
      { resModel: 'res.partner', resId: 1 },
      { resModel: 'sale.order', resId: 2 },
      { resModel: 'res.partner', resId: 3 },
      { resModel: null, resId: 4 },
      { resModel: 'res.partner', resId: null },
    ];
    const byModel = classifyByModel(ratings);
    expect([...byModel.keys()]).toEqual(['res.partner', 'sale.order']);
    expect(byModel.get('res.partner')).toEqual({
      ratings: [ratings[0], ratings[2]],
      recordIds: [1, 3],
    });
    expect(byModel.get('sale.order')).toEqual({ ratings: [ratings[1]], recordIds: [2] });
  });
});

describe('defaultAccessToken', () => {
  test('is a fresh 32-char lowercase hex uuid', () => {
    const token = defaultAccessToken();
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    expect(defaultAccessToken()).not.toBe(token);
  });
});
