import { describe, expect, test } from 'bun:test';

import {
  planMessageUpdateContent,
  planRatedMessageValues,
  splitMessageCreateValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/models/mail_thread.py
//   _message_create :168-206, _message_update_content :211-219.

describe('splitMessageCreateValues', () => {
  test('strips the rating keys from the message values', () => {
    expect(
      splitMessageCreateValues([{ body: 'x', ratingValue: 3, ratingId: null }, { body: 'y' }]),
    ).toEqual([
      { innerValues: { body: 'x' }, ratingValue: 3, ratingId: null },
      { innerValues: { body: 'y' }, ratingValue: undefined, ratingId: undefined },
    ]);
  });
});

describe('planRatedMessageValues', () => {
  const message = {
    id: 10,
    resId: 4,
    model: 'res.partner',
    authorId: 3,
    bodyPlaintext: 'Hello',
  };

  test('creates a consumed rating from a rating value', () => {
    expect(
      planRatedMessageValues({
        message,
        originalValues: { ratingValue: 5 },
        userPartnerId: 3,
      }),
    ).toEqual({
      createValues: {
        rating: 5,
        feedback: 'Hello',
        resModel: 'res.partner',
        resId: 4,
        consumed: true,
        partnerId: 3,
        messageId: 10,
      },
      linkRatingId: null,
    });
  });

  test('does not link the message when the author differs', () => {
    const plan = planRatedMessageValues({
      message: { ...message, authorId: 8 },
      originalValues: { ratingValue: 5 },
      userPartnerId: 3,
    });
    expect(plan.createValues).toEqual({
      rating: 5,
      feedback: 'Hello',
      resModel: 'res.partner',
      resId: 4,
      consumed: true,
      partnerId: 3,
    });
  });

  test('links an existing rating when partner, model and res_id match', () => {
    const ratingById = { id: 21, partnerId: 3, resModel: 'res.partner', resId: 4 };
    expect(
      planRatedMessageValues({
        message,
        originalValues: { ratingValue: 0, ratingId: 21 },
        userPartnerId: 3,
        ratingById,
      }),
    ).toEqual({ createValues: null, linkRatingId: 21 });
  });

  test('does not link on a partner, model or res_id mismatch', () => {
    for (const ratingById of [
      { id: 21, partnerId: 8, resModel: 'res.partner', resId: 4 },
      { id: 21, partnerId: null, resModel: 'res.partner', resId: 4 },
      { id: 21, partnerId: 3, resModel: 'sale.order', resId: 4 },
      { id: 21, partnerId: 3, resModel: 'res.partner', resId: 5 },
    ]) {
      expect(
        planRatedMessageValues({
          message,
          originalValues: { ratingValue: 0, ratingId: 21 },
          userPartnerId: 3,
          ratingById,
        }),
      ).toEqual({ createValues: null, linkRatingId: null });
    }
  });

  test('does nothing without a rating value or id', () => {
    expect(planRatedMessageValues({ message, originalValues: {}, userPartnerId: 3 })).toEqual({
      createValues: null,
      linkRatingId: null,
    });
  });
});

describe('planMessageUpdateContent', () => {
  test('a truthy value updates the rating and the feedback', () => {
    expect(
      planMessageUpdateContent({
        ratingValue: 4,
        ratingId: 9,
        ratingIds: [9],
        bodyPlaintext: 'ok',
      }),
    ).toEqual({
      setRating: { ratingId: 9, rating: 4, feedback: 'ok' },
      unlinkRatingIds: [],
    });
  });

  test('exactly false unlinks the message ratings', () => {
    expect(
      planMessageUpdateContent({
        ratingValue: false,
        ratingId: 9,
        ratingIds: [9, 10],
        bodyPlaintext: 'ok',
      }),
    ).toEqual({ setRating: null, unlinkRatingIds: [9, 10] });
  });

  test('0 and null are neither truthy nor exactly false', () => {
    for (const ratingValue of [0, null]) {
      expect(
        planMessageUpdateContent({
          ratingValue,
          ratingId: 9,
          ratingIds: [9],
          bodyPlaintext: 'ok',
        }),
      ).toEqual({ setRating: null, unlinkRatingIds: [] });
    }
  });

  test('an empty rating id makes the update a no-op', () => {
    expect(
      planMessageUpdateContent({
        ratingValue: 4,
        ratingId: null,
        ratingIds: [],
        bodyPlaintext: 'ok',
      }),
    ).toEqual({ setRating: null, unlinkRatingIds: [] });
  });
});
