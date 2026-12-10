import { describe, expect, test } from 'bun:test';

import {
  computeMessageBodyWithTrackings,
  computeMessageParentId,
  computeMessageRealAuthor,
  computeMessageSubject,
} from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_thread.py:
// _message_compute_body_with_trackings:3159-3172,
// _message_compute_real_author:3174-3186, _message_compute_parent_id:3188-3211,
// _message_compute_subject:3213-3221, and odoo/tools/mail.py
// append_content_to_html:739-790.

describe('computeMessageBodyWithTrackings (mail_thread.py:3159-3172)', () => {
  test('tracking html is appended after the body without line breaks', () => {
    expect(
      computeMessageBodyWithTrackings({
        body: '<p>Hello</p>',
        trackingValues: ['status', 'priority'],
        renderTrackingHtml: (values) => `<div class="o_mail_tracking">${values.join('|')}</div>`,
      }),
    ).toBe('<p>Hello</p><div class="o_mail_tracking">priority|status</div>');
  });

  test('tracking values are rendered in reversed order (most important last)', () => {
    let rendered: readonly string[] = [];
    computeMessageBodyWithTrackings({
      body: '',
      trackingValues: ['first', 'second', 'third'],
      renderTrackingHtml: (values) => {
        rendered = values;
        return '';
      },
    });
    expect(rendered).toEqual(['third', 'second', 'first']);
  });

  test('the rendered html is stripped before appending', () => {
    expect(
      computeMessageBodyWithTrackings({
        body: '<p>Hello</p>',
        trackingValues: [],
        renderTrackingHtml: () => '  <div>Track</div>\n',
      }),
    ).toBe('<p>Hello</p><div>Track</div>');
  });

  test('tracking html is inserted before </body> (append_content_to_html)', () => {
    expect(
      computeMessageBodyWithTrackings({
        body: '<html><body><p>Hello</p></body></html>',
        trackingValues: [],
        renderTrackingHtml: () => '<div>Track</div>',
      }),
    ).toBe('<html><body><p>Hello</p><div>Track</div></body></html>');
  });

  test('tracking html is inserted before </html> when there is no </body>', () => {
    expect(
      computeMessageBodyWithTrackings({
        body: '<html><p>Hello</p></html>',
        trackingValues: [],
        renderTrackingHtml: () => '<div>Track</div>',
      }),
    ).toBe('<html><p>Hello</p><div>Track</div></html>');
  });

  test('html, body, head and doctype wrappers of the tracking html are removed', () => {
    expect(
      computeMessageBodyWithTrackings({
        body: '<p>Hello</p>',
        trackingValues: [],
        renderTrackingHtml: () => '<!DOCTYPE html><body><div>Track</div></body>',
      }),
    ).toBe('<p>Hello</p><div>Track</div>');
  });

  test('body tags are lowercased like append_content_to_html', () => {
    expect(
      computeMessageBodyWithTrackings({
        body: '<DIV>Hello</DIV>',
        trackingValues: [],
        renderTrackingHtml: () => '<div>Track</div>',
      }),
    ).toBe('<div>Hello</div><div>Track</div>');
  });
});

describe('computeMessageRealAuthor (mail_thread.py:3174-3186)', () => {
  const base = {
    currentUserActive: true,
    currentUserPartnerId: 7n,
    authorId: 5n,
    authorActive: true,
    rootPartnerId: 1n,
  };

  test('an active current user is the real author', () => {
    expect(computeMessageRealAuthor(base)).toBe(7n);
  });

  test('an inactive user falls back to the active message author', () => {
    expect(computeMessageRealAuthor({ ...base, currentUserActive: false })).toBe(5n);
  });

  test('an inactive author leaves no real author', () => {
    expect(
      computeMessageRealAuthor({ ...base, currentUserActive: false, authorActive: false }),
    ).toBeNull();
    expect(
      computeMessageRealAuthor({ ...base, currentUserActive: false, authorActive: null }),
    ).toBeNull();
  });

  test('the root (OdooBot) partner is never the real author', () => {
    expect(
      computeMessageRealAuthor({
        ...base,
        currentUserActive: false,
        authorId: 1n,
        rootPartnerId: 1n,
      }),
    ).toBeNull();
  });

  test('no author and an inactive user gives no real author', () => {
    expect(
      computeMessageRealAuthor({ ...base, currentUserActive: false, authorId: null }),
    ).toBeNull();
  });
});

describe('computeMessageParentId (mail_thread.py:3188-3211)', () => {
  const candidates = [
    { id: 5n, messageType: 'note', date: '2024-01-03 10:00:00', createDate: '2024-01-03 10:00:00' },
    {
      id: 6n,
      messageType: 'comment',
      date: '2024-01-01 10:00:00',
      createDate: '2024-01-01 10:00:00',
    },
    {
      id: 7n,
      messageType: 'email',
      date: '2024-01-02 10:00:00',
      createDate: '2024-01-02 10:00:00',
    },
    {
      id: 8n,
      messageType: 'comment',
      date: '2024-01-02 10:00:00',
      createDate: '2024-01-02 10:00:00',
    },
    { id: 9n, messageType: 'comment', date: null, createDate: '2024-02-01 09:00:00' },
  ];

  test('a valid given parent is kept, even on a flat thread', () => {
    expect(
      computeMessageParentId({
        parentId: 42n,
        parentMatches: true,
        mailFlatThread: true,
        flatThreadCandidates: candidates,
      }),
    ).toBe(42n);
  });

  test('without a valid parent a flat thread links to the newest content message', () => {
    // :3206-3210 sorts by (is comment/email, date or create_date, id) desc.
    expect(
      computeMessageParentId({
        parentId: 99n,
        parentMatches: false,
        mailFlatThread: true,
        flatThreadCandidates: candidates,
      }),
    ).toBe(9n);
  });

  test('a comment or email is preferred over a newer note', () => {
    expect(
      computeMessageParentId({
        mailFlatThread: true,
        flatThreadCandidates: [
          { id: 1n, messageType: 'note', date: '2024-05-01 00:00:00' },
          { id: 2n, messageType: 'comment', date: '2024-01-01 00:00:00' },
        ],
      }),
    ).toBe(2n);
  });

  test('among content messages the latest date wins, then the highest id', () => {
    expect(
      computeMessageParentId({
        mailFlatThread: true,
        flatThreadCandidates: [
          { id: 1n, messageType: 'comment', date: '2024-01-01 00:00:00' },
          { id: 2n, messageType: 'comment', date: '2024-01-01 00:00:00' },
        ],
      }),
    ).toBe(2n);
  });

  test('a missing date falls back to create_date', () => {
    expect(
      computeMessageParentId({
        mailFlatThread: true,
        flatThreadCandidates: [
          { id: 1n, messageType: 'comment', date: '2024-01-01 00:00:00' },
          { id: 2n, messageType: 'comment', date: null, createDate: '2024-01-02 00:00:00' },
        ],
      }),
    ).toBe(2n);
  });

  test('a not-flat thread with no valid parent has no ancestor', () => {
    expect(
      computeMessageParentId({
        parentId: 99n,
        parentMatches: false,
        mailFlatThread: false,
        flatThreadCandidates: candidates,
      }),
    ).toBeNull();
  });

  test('no candidate leaves the ancestor empty', () => {
    expect(computeMessageParentId({ mailFlatThread: true, flatThreadCandidates: [] })).toBeNull();
  });
});

describe('computeMessageSubject (mail_thread.py:3213-3221)', () => {
  test('a short display name is kept', () => {
    expect(computeMessageSubject('Sale Order SO0001')).toBe('Sale Order SO0001');
  });

  test('a missing display name is the empty Char default', () => {
    expect(computeMessageSubject(null)).toBe('');
    expect(computeMessageSubject('')).toBe('');
  });

  test('whitespace is collapsed like textwrap.shorten', () => {
    expect(computeMessageSubject('  Sale\t\n Order  SO0001  ')).toBe('Sale Order SO0001');
  });

  test('a long display name is shortened to 100 columns with "..."', () => {
    expect(
      computeMessageSubject(
        'A very long record name that keeps going and going with many words to exceed one hundred columns easily',
      ),
    ).toBe(
      'A very long record name that keeps going and going with many words to exceed one hundred columns...',
    );
  });

  test('a single long word keeps textwrap behavior', () => {
    expect(computeMessageSubject('x'.repeat(120))).toBe('...');
  });
});
