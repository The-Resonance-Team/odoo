import { describe, expect, test } from 'bun:test';

import { computeIsCurrentUserOrGuestAuthor, computeMessageAuthor } from '../index';
import type { CurrentUserGuestAuthorValues, MessageAuthorValues } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_message.py:372-383
// (_compute_is_current_user_or_guest_author) and :163-174 (default_get),
// resolving through odoo-old/addons/mail/models/mail_thread.py:3135-3157
// (_message_compute_author).

const baseAuthor: CurrentUserGuestAuthorValues = {
  authorId: null,
  authorGuestId: null,
  userPartnerId: 7,
  contextGuestId: null,
  isPublicUser: false,
};

describe('computeIsCurrentUserOrGuestAuthor', () => {
  test('the current user authored the message through their partner', () => {
    expect(computeIsCurrentUserOrGuestAuthor({ ...baseAuthor, authorId: 7 })).toBe(true);
  });

  test('another partner is not the current user', () => {
    expect(computeIsCurrentUserOrGuestAuthor({ ...baseAuthor, authorId: 8 })).toBe(false);
  });

  test('a public user is never the author through the partner branch', () => {
    expect(
      computeIsCurrentUserOrGuestAuthor({ ...baseAuthor, authorId: 7, isPublicUser: true }),
    ).toBe(false);
  });

  test('the context guest authored the message', () => {
    expect(
      computeIsCurrentUserOrGuestAuthor({
        ...baseAuthor,
        authorGuestId: 3,
        contextGuestId: 3,
        isPublicUser: true,
      }),
    ).toBe(true);
  });

  test('a guest author without a context guest does not match', () => {
    expect(computeIsCurrentUserOrGuestAuthor({ ...baseAuthor, authorGuestId: 3 })).toBe(false);
  });

  test('no author and no guest is false', () => {
    expect(computeIsCurrentUserOrGuestAuthor(baseAuthor)).toBe(false);
  });
});

const currentUserPartner = { id: 7, emailFormatted: 'Mitchell Admin <admin@example.com>' };

const baseValues: MessageAuthorValues = { currentUserPartner };

describe('computeMessageAuthor', () => {
  test('missing author and email resolve to the current user partner', () => {
    expect(computeMessageAuthor(baseValues)).toEqual({
      authorId: 7,
      emailFrom: 'Mitchell Admin <admin@example.com>',
    });
  });

  test('an email resolves to the matching partner, keeping the email', () => {
    expect(
      computeMessageAuthor({
        ...baseValues,
        emailFrom: 'customer@example.com',
        partnerByEmail: { id: 42, emailFormatted: '"Customer" <customer@example.com>' },
      }),
    ).toEqual({ authorId: 42, emailFrom: 'customer@example.com' });
  });

  test('an unmatched email leaves the author empty', () => {
    expect(computeMessageAuthor({ ...baseValues, emailFrom: 'unknown@example.com' })).toEqual({
      authorId: null,
      emailFrom: 'unknown@example.com',
    });
  });

  test('a missing email is the author partner formatted email', () => {
    expect(
      computeMessageAuthor({
        ...baseValues,
        authorId: 5,
        authorPartner: { id: 5, emailFormatted: 'Five <five@example.com>' },
      }),
    ).toEqual({ authorId: 5, emailFrom: 'Five <five@example.com>' });
  });

  test('a given author and email are left untouched', () => {
    expect(
      computeMessageAuthor({
        ...baseValues,
        authorId: 5,
        emailFrom: 'given@example.com',
        authorPartner: { id: 5, emailFormatted: 'Five <five@example.com>' },
      }),
    ).toEqual({ authorId: 5, emailFrom: 'given@example.com' });
  });

  test('Odoo False author is not None: no resolution happens', () => {
    expect(computeMessageAuthor({ ...baseValues, authorId: null })).toEqual({
      authorId: null,
      emailFrom: null,
    });
  });

  test('Odoo False email is falsey: the current user branch overwrites it', () => {
    expect(computeMessageAuthor({ ...baseValues, emailFrom: null })).toEqual({
      authorId: 7,
      emailFrom: 'Mitchell Admin <admin@example.com>',
    });
  });

  test('Odoo False email with an author stays False', () => {
    expect(computeMessageAuthor({ ...baseValues, authorId: 5, emailFrom: null })).toEqual({
      authorId: 5,
      emailFrom: null,
    });
  });
});
