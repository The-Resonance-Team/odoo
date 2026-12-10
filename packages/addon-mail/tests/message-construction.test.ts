import { describe, expect, test } from 'bun:test';

import { computeMessageIdToken, isEmptyMessage, isThreadMessage } from '../index';
import type { EmptyMessageValues } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_message.py:
// _filter_empty:1513-1517, _get_empty_domain:1519-1530, _get_message_id:1546-1556,
// _is_thread_message:1558-1563.

const emptyMessage: EmptyMessageValues = {
  body: null,
  attachmentCount: 0,
  endedPollCount: 0,
  startedPollCount: 0,
  subtypeDescription: null,
};

describe('isEmptyMessage', () => {
  test('a message with no content is empty', () => {
    expect(isEmptyMessage(emptyMessage)).toBe(true);
    expect(isEmptyMessage({ ...emptyMessage, body: '' })).toBe(true);
  });

  test('an edited marker body is empty', () => {
    expect(
      isEmptyMessage({
        ...emptyMessage,
        body: '<span class="o-mail-Message-edited" title="x"></span>',
      }),
    ).toBe(true);
  });

  test('attachments, polls or a subtype description make it non-empty', () => {
    expect(isEmptyMessage({ ...emptyMessage, attachmentCount: 1 })).toBe(false);
    expect(isEmptyMessage({ ...emptyMessage, endedPollCount: 1 })).toBe(false);
    expect(isEmptyMessage({ ...emptyMessage, startedPollCount: 1 })).toBe(false);
    expect(isEmptyMessage({ ...emptyMessage, subtypeDescription: 'Note' })).toBe(false);
  });

  test('an empty subtype description is Odoo False', () => {
    expect(isEmptyMessage({ ...emptyMessage, subtypeDescription: '' })).toBe(true);
  });

  test('a whitespace body does not match the empty domain', () => {
    expect(isEmptyMessage({ ...emptyMessage, body: '   ' })).toBe(false);
  });

  test('a formatting-only html body does not match the empty domain', () => {
    expect(isEmptyMessage({ ...emptyMessage, body: '<p style="color:red"><br></p>' })).toBe(false);
  });

  test('a non-empty body is not empty', () => {
    expect(isEmptyMessage({ ...emptyMessage, body: '<p>Hello</p>' })).toBe(false);
  });
});

describe('isThreadMessage', () => {
  test('a message with a model and res_id is a thread message', () => {
    expect(isThreadMessage({ message: { model: 'res.partner', resId: 5 } })).toBe(true);
  });

  test('the mail.thread pseudo-model is not a thread message', () => {
    expect(isThreadMessage({ message: { model: 'mail.thread', resId: 5 } })).toBe(false);
  });

  test('a missing res_id or model is not a thread message', () => {
    expect(isThreadMessage({ message: { model: 'res.partner', resId: null } })).toBe(false);
    expect(isThreadMessage({ message: { model: null, resId: 5 } })).toBe(false);
  });

  test('an empty message falls back to the thread model and first id', () => {
    expect(isThreadMessage({ message: null, thread: { model: 'res.partner', ids: [5] } })).toBe(
      true,
    );
    expect(isThreadMessage({ message: null, thread: { model: 'mail.thread', ids: [5] } })).toBe(
      false,
    );
    expect(isThreadMessage({ message: null, thread: { model: 'res.partner', ids: [] } })).toBe(
      false,
    );
  });

  test('a non-empty message never falls back to the thread', () => {
    expect(
      isThreadMessage({
        message: { model: null, resId: null },
        thread: { model: 'res.partner', ids: [5] },
      }),
    ).toBe(false);
  });
});

describe('computeMessageIdToken', () => {
  test('forced reply-to-new wins over the thread token', () => {
    expect(
      computeMessageIdToken({
        replyToForceNew: true,
        model: 'res.partner',
        resId: 5,
        isThreadMessage: true,
      }),
    ).toBe('reply_to');
  });

  test('a thread message uses res_id-model', () => {
    expect(
      computeMessageIdToken({
        replyToForceNew: false,
        model: 'res.partner',
        resId: 5,
        isThreadMessage: true,
      }),
    ).toBe('5-res.partner');
  });

  test('a non-thread message is private', () => {
    expect(
      computeMessageIdToken({
        replyToForceNew: false,
        model: 'res.partner',
        resId: 5,
        isThreadMessage: false,
      }),
    ).toBe('private');
  });

  test('a falsey model or res_id is private', () => {
    expect(
      computeMessageIdToken({
        replyToForceNew: false,
        model: '',
        resId: 5,
        isThreadMessage: true,
      }),
    ).toBe('private');
    expect(
      computeMessageIdToken({
        replyToForceNew: false,
        model: 'res.partner',
        resId: 0,
        isThreadMessage: true,
      }),
    ).toBe('private');
  });
});
