import { describe, expect, test } from 'bun:test';

import {
  applyCurrentUserOrGuestAuthor,
  formatAttachmentValues,
  formatAuthor,
  formatLinkedThread,
  formatMessageValues,
  formatThread,
  getDefaultFormatPropertiesNames,
  groupReactions,
  isMessageSubtypeNote,
  normalizeAttachmentMimetype,
} from '../index';

describe('mail.message portal formatting (models/mail_message.py)', () => {
  test('_portal_get_default_format_properties_names (:52-76)', () => {
    expect([...getDefaultFormatPropertiesNames()].sort()).toEqual(
      [
        'attachment_ids',
        'author_id',
        'author_guest_id',
        'body',
        'date',
        'id',
        'is_bookmarked',
        'is_internal',
        'is_message_subtype_note',
        'message_type',
        'model',
        'published_date_str',
        'res_id',
        'subtype_id',
      ].sort(),
    );
  });

  test('_compute_is_current_user_or_guest_author (:11-29)', () => {
    const messages = [
      { id: 1, authorId: 5, model: 'sale.order', resId: 7, isCurrentUserOrGuestAuthor: false },
      { id: 2, authorId: 6, model: 'sale.order', resId: 7, isCurrentUserOrGuestAuthor: false },
      { id: 3, authorId: 5, model: 'res.partner', resId: 7, isCurrentUserOrGuestAuthor: true },
    ];
    expect(
      applyCurrentUserOrGuestAuthor(messages, {
        portalPartnerId: 5,
        portalThreadModel: 'sale.order',
        portalThreadId: 7,
      }).map((message) => message.isCurrentUserOrGuestAuthor),
    ).toEqual([true, false, true]);
    // Without portal data Odoo returns before touching any message.
    expect(
      applyCurrentUserOrGuestAuthor(messages, {
        portalPartnerId: null,
        portalThreadModel: 'sale.order',
        portalThreadId: 7,
      }),
    ).toEqual(messages);
  });

  test('is_message_subtype_note (:113-114)', () => {
    expect(isMessageSubtypeNote(null, 10)).toBe(false);
    expect(isMessageSubtypeNote(9, 10)).toBe(false);
    expect(isMessageSubtypeNote(10, 10)).toBe(true);
  });

  test('Safari video mimetype (:185-189)', () => {
    expect(normalizeAttachmentMimetype('video/mp4', true)).toBe('application/octet-stream');
    expect(normalizeAttachmentMimetype('image/png', true)).toBe('image/png');
    expect(normalizeAttachmentMimetype('video/mp4', false)).toBe('video/mp4');
    expect(normalizeAttachmentMimetype(false, true)).toBe(false);
  });

  test('reaction grouping (:120-141) groups non-consecutive contents and dedupes', () => {
    const groups = groupReactions(
      [
        { id: 1, content: '+1', partner: { id: 7, name: 'A' } },
        { id: 2, content: 'heart', guest: { id: 3, name: 'G' } },
        { id: 3, content: '+1', partner: { id: 7, name: 'A' } },
        { id: 4, content: '+1', guest: { id: 3, name: 'G' } },
      ],
      42,
    );
    expect(groups).toEqual([
      {
        content: '+1',
        count: 3,
        guests: [{ id: 3, name: 'G' }],
        message: 42,
        partners: [{ id: 7, name: 'A' }],
      },
      {
        content: 'heart',
        count: 1,
        guests: [{ id: 3, name: 'G' }],
        message: 42,
        partners: [],
      },
    ]);
  });

  test('author and thread values (:143-170)', () => {
    expect(formatAuthor(null)).toBe(false);
    expect(formatAuthor({ id: 1, name: 'A', avatar128AccessToken: 't' })).toEqual({
      id: 1,
      name: 'A',
      avatar_128_access_token: 't',
    });
    expect(formatThread({ hasMailThread: true, resId: 4, model: 'sale.order' })).toEqual({
      has_mail_thread: true,
      id: 4,
      model: 'sale.order',
    });
    expect(formatLinkedThread(null)).toBe(false);
    expect(formatLinkedThread({ id: 4, model: 'sale.order', displayName: 'S0004' })).toEqual({
      id: 4,
      model: 'sale.order',
      display_name: 'S0004',
    });
  });

  test('formatMessageValues (:107-159)', () => {
    const base = {
      body: '<p>Hello</p>',
      subtypeId: 10,
      noteId: 10,
      propertiesNames: new Set(['is_message_subtype_note', 'published_date_str']),
      date: '2026-01-01 10:00:00',
      formattedDate: 'Jan 1, 2026',
      reactions: [],
      author: { id: 1, name: 'A', avatar128AccessToken: null },
      hasMailThread: true,
      resId: 4,
      model: 'sale.order',
    };
    expect(formatMessageValues(base)).toEqual({
      body: ['markup', '<p>Hello</p>'],
      is_message_subtype_note: true,
      published_date_str: 'Jan 1, 2026',
      reactions: [],
      author_id: { id: 1, name: 'A', avatar_128_access_token: null },
      thread: { has_mail_thread: true, id: 4, model: 'sale.order' },
    });
    const noDate = formatMessageValues({ ...base, date: null });
    expect(noDate.published_date_str).toBe('');
    const withoutProperties = formatMessageValues({ ...base, propertiesNames: new Set() });
    expect(withoutProperties.is_message_subtype_note).toBeUndefined();
    expect(withoutProperties.published_date_str).toBeUndefined();
  });

  test('formatAttachmentValues (:176-196)', () => {
    const attachment = { id: 1, mimetype: 'video/mp4', name: 'v.mp4' };
    expect(
      formatAttachmentValues(attachment, {
        isSafari: true,
        isCurrentUserOrGuestAuthor: true,
        rawAccessToken: 'r',
        thumbnailAccessToken: 't',
        ownershipToken: 'o',
      }),
    ).toEqual({
      id: 1,
      mimetype: 'application/octet-stream',
      name: 'v.mp4',
      raw_access_token: 'r',
      thumbnail_access_token: 't',
      ownership_token: 'o',
    });
    expect(
      formatAttachmentValues(attachment, {
        isSafari: false,
        isCurrentUserOrGuestAuthor: false,
        rawAccessToken: 'r',
        thumbnailAccessToken: 't',
      }),
    ).toEqual({
      id: 1,
      mimetype: 'video/mp4',
      name: 'v.mp4',
      raw_access_token: 'r',
      thumbnail_access_token: 't',
    });
  });
});
