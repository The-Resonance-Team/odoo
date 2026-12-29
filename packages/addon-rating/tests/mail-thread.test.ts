import { describe, expect, test } from 'bun:test';

import {
  RATING_APPLY_DEFAULT_SUBTYPE_XMLID,
  RATING_NOTIFY_DELAY_HOURS,
  RatingError,
  buildRatingBody,
  checkRatingApplyRate,
  checkRatingApplyTarget,
  computeScheduledDate,
  getAllowedMessageParams,
  getMessageCreateIgnoreFieldNames,
  getRatingOperator,
  getRatingPartner,
  planRatingAccessToken,
  planRatingApplyMessage,
  ratingApplyValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/models/mail_thread.py
//   ignore fields :25-27, default subtype :31-32, operator :34-41,
//   partner :43-51, access token :55-79, rating_apply :99-163,
//   _message_create :168-206, allowed params :208-209,
//   _message_update_content :211-219.

describe('getMessageCreateIgnoreFieldNames', () => {
  test('adds rating_id to the base set', () => {
    expect([...getMessageCreateIgnoreFieldNames(['body', 'subject'])]).toEqual([
      'body',
      'subject',
      'rating_id',
    ]);
  });
});

describe('getRatingOperator', () => {
  test('is the user partner when user_id exists and is set', () => {
    expect(getRatingOperator({ hasUserIdField: true, userIdPartnerId: 5 })).toBe(5);
  });

  test('is empty otherwise', () => {
    expect(getRatingOperator({ hasUserIdField: true, userIdPartnerId: null })).toBeNull();
    expect(getRatingOperator({ hasUserIdField: false, userIdPartnerId: 5 })).toBeNull();
  });
});

describe('getRatingPartner', () => {
  test('is the customer when partner_id exists and is set', () => {
    expect(getRatingPartner({ hasPartnerIdField: true, partnerId: 8 })).toBe(8);
    expect(getRatingPartner({ hasPartnerIdField: true, partnerId: 0 })).toBeNull();
    expect(getRatingPartner({ hasPartnerIdField: false, partnerId: 8 })).toBeNull();
  });
});

describe('planRatingAccessToken', () => {
  const base = { partnerId: 3, ratedPartnerId: 7, resModel: 'res.partner', resId: 11 };

  test('reuses the first unconsumed rating of the partner', () => {
    expect(
      planRatingAccessToken({
        ...base,
        existingRatings: [
          { id: 1, partnerId: 3, consumed: true },
          { id: 2, partnerId: 3, consumed: false },
          { id: 3, partnerId: 3, consumed: false },
          { id: 4, partnerId: 5, consumed: false },
        ],
      }),
    ).toEqual({ existingRatingId: 2, createValues: null });
  });

  test('plans a new rating otherwise', () => {
    expect(
      planRatingAccessToken({
        ...base,
        ratedPartnerId: null,
        existingRatings: [{ id: 1, partnerId: 3, consumed: true }],
      }),
    ).toEqual({
      existingRatingId: null,
      createValues: {
        partnerId: 3,
        ratedPartnerId: null,
        resModel: 'res.partner',
        resId: 11,
        isInternal: false,
      },
    });
  });
});

describe('checkRatingApplyRate', () => {
  test('accepts 0 through 5', () => {
    expect(() => checkRatingApplyRate(0)).not.toThrow();
    expect(() => checkRatingApplyRate(5)).not.toThrow();
  });

  test('rejects outside the range with the Odoo message', () => {
    for (const rate of [-1, 6]) {
      expect(() => checkRatingApplyRate(rate)).toThrow(RatingError);
    }
    try {
      checkRatingApplyRate(6);
    } catch (error) {
      expect((error as RatingError).code).toBe('invalid-rate');
      expect((error as RatingError).message).toBe(
        'Wrong rating value. A rate should be between 0 and 5 (received 6).',
      );
    }
  });
});

describe('checkRatingApplyTarget', () => {
  test('requires a rating', () => {
    expect(() => checkRatingApplyTarget(3)).not.toThrow();
    expect(() => checkRatingApplyTarget(null)).toThrow(RatingError);
    expect(() => checkRatingApplyTarget(undefined)).toThrow(RatingError);
  });
});

describe('ratingApplyValues', () => {
  test('is the consumed rating write', () => {
    expect(ratingApplyValues(4)).toEqual({ rating: 4, feedback: null, consumed: true });
    expect(ratingApplyValues(4, 'Nice')).toEqual({
      rating: 4,
      feedback: 'Nice',
      consumed: true,
    });
  });
});

describe('buildRatingBody', () => {
  test('is the image plus the HTML feedback', () => {
    expect(
      buildRatingBody({
        ratingImageUrl: '/rating/static/src/img/rating_5.png',
        rate: 5,
        feedbackHtml: '<p>Great</p>',
      }),
    ).toBe(
      "<img src='/rating/static/src/img/rating_5.png' alt=':5/5' style='width:18px;height:18px;float:left;margin-right: 5px;'/><p>Great</p>",
    );
  });
});

describe('computeScheduledDate', () => {
  const now = new Date('2026-01-01T00:00:00Z');

  test('delays by the Odoo constant of two hours', () => {
    expect(RATING_NOTIFY_DELAY_HOURS).toBe(2);
  });

  test('delays by two hours when asked', () => {
    expect(computeScheduledDate(now, true)?.toISOString()).toBe('2026-01-01T02:00:00.000Z');
    expect(computeScheduledDate(now, false)).toBeNull();
  });
});

describe('planRatingApplyMessage', () => {
  const base = {
    notifyDelaySend: false,
    now: new Date('2026-01-01T00:00:00Z'),
    ratingImageUrl: '/rating/static/src/img/rating_5.png',
    rate: 5,
    feedbackHtml: 'Great',
    partnerId: 7,
    ratingId: 9,
  };

  test('updates the rating message when it exists', () => {
    const plan = planRatingApplyMessage({ ...base, messageId: 12 });
    expect(plan).toEqual({
      mode: 'update',
      messageId: 12,
      body: buildRatingBody(base),
      scheduledDate: null,
    });
  });

  test('posts with the default subtype when none is given', () => {
    const plan = planRatingApplyMessage({ ...base, messageId: null });
    expect(plan).toEqual({
      mode: 'post',
      body: buildRatingBody(base),
      scheduledDate: null,
      authorId: 7,
      ratingId: 9,
      subtype: { kind: 'default' },
    });
    expect(RATING_APPLY_DEFAULT_SUBTYPE_XMLID).toBe('mail.mt_comment');
  });

  test('posts with the given subtype xmlid', () => {
    const plan = planRatingApplyMessage({
      ...base,
      messageId: null,
      subtypeXmlid: 'mail.mt_note',
    });
    expect(plan.mode === 'post' && plan.subtype).toEqual({
      kind: 'xmlid',
      xmlid: 'mail.mt_note',
    });
  });

  test('has no author when the partner is empty', () => {
    const plan = planRatingApplyMessage({ ...base, partnerId: null, messageId: null });
    expect(plan.mode === 'post' && plan.authorId).toBeNull();
  });
});

describe('getAllowedMessageParams', () => {
  test('adds rating_value', () => {
    expect([...getAllowedMessageParams(['body'])]).toEqual(['body', 'rating_value']);
  });
});
