import { describe, expect, test } from 'bun:test';

import { extractLinkedMessageIds } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_message.py:334-360
// (_compute_linked_message_ids). The extracted XPath is
// //a[contains(@class, 'o_message_redirect') and @data-oe-model='mail.message']/@data-oe-id
// and int() errors are suppressed.

const anchor = (attributes: string): string => `<a ${attributes}>open</a>`;
const redirect = (id: string): string =>
  anchor(`class="o_message_redirect" data-oe-model="mail.message" data-oe-id="${id}"`);

describe('extractLinkedMessageIds', () => {
  test('an empty or formatting-only body has no linked messages', () => {
    expect(extractLinkedMessageIds(null)).toEqual([]);
    expect(extractLinkedMessageIds('')).toEqual([]);
    expect(extractLinkedMessageIds('<p style="color:red"><br></p>')).toEqual([]);
  });

  test('a redirect anchor to a message contributes its id', () => {
    expect(extractLinkedMessageIds(`<p>${redirect('12')}</p>`)).toEqual([12]);
  });

  test('the class match is a substring, as contains(@class, ...)', () => {
    expect(
      extractLinkedMessageIds(
        anchor('class="btn o_message_redirect link" data-oe-model="mail.message" data-oe-id="3"'),
      ),
    ).toEqual([3]);
    // contains() does not require a word boundary.
    expect(
      extractLinkedMessageIds(
        anchor('class="o_message_redirected" data-oe-model="mail.message" data-oe-id="4"'),
      ),
    ).toEqual([4]);
  });

  test('the model must be exactly mail.message', () => {
    expect(
      extractLinkedMessageIds(
        anchor('class="o_message_redirect" data-oe-model="res.partner" data-oe-id="5"'),
      ),
    ).toEqual([]);
    expect(extractLinkedMessageIds(anchor('class="o_message_redirect" data-oe-id="5"'))).toEqual(
      [],
    );
  });

  test('an anchor without a class or id is ignored', () => {
    expect(extractLinkedMessageIds(anchor('data-oe-model="mail.message" data-oe-id="5"'))).toEqual(
      [],
    );
    expect(
      extractLinkedMessageIds(anchor('class="o_message_redirect" data-oe-model="mail.message"')),
    ).toEqual([]);
  });

  test('values int() rejects are suppressed', () => {
    for (const value of ['abc', '', '1.5', '1 2', '0x10', '5_', '_5', '++5']) {
      expect(extractLinkedMessageIds(redirect(value))).toEqual([]);
    }
  });

  test('int() accepts whitespace, a sign and digit underscores', () => {
    expect(extractLinkedMessageIds(redirect(' 42 '))).toEqual([42]);
    expect(extractLinkedMessageIds(redirect('+7'))).toEqual([7]);
    expect(extractLinkedMessageIds(redirect('1_0'))).toEqual([10]);
    expect(extractLinkedMessageIds(redirect('08'))).toEqual([8]);
    expect(extractLinkedMessageIds(redirect('0'))).toEqual([0]);
  });

  test('ids keep document order and duplicates', () => {
    expect(extractLinkedMessageIds(redirect('2') + redirect('1') + redirect('2'))).toEqual([
      2, 1, 2,
    ]);
  });

  test('attribute values are entity-decoded like the HTML parser', () => {
    expect(extractLinkedMessageIds(redirect('&#49;2'))).toEqual([12]);
    expect(
      extractLinkedMessageIds(
        anchor('class="o_message_redirect" data-oe-model="mail&#46;message" data-oe-id="6"'),
      ),
    ).toEqual([6]);
  });

  test('tag and attribute names are case-insensitive', () => {
    expect(
      extractLinkedMessageIds(
        '<A CLASS="o_message_redirect" DATA-OE-MODEL="mail.message" DATA-OE-ID="9">x</A>',
      ),
    ).toEqual([9]);
  });

  test('single-quoted and unquoted attribute values are read', () => {
    expect(
      extractLinkedMessageIds(
        "<a class='o_message_redirect' data-oe-model=mail.message data-oe-id=11>x</a>",
      ),
    ).toEqual([11]);
  });

  test('a greater-than sign inside a quoted value does not end the tag', () => {
    expect(
      extractLinkedMessageIds(
        anchor(
          'title="a > b" class="o_message_redirect" data-oe-model="mail.message" data-oe-id="13"',
        ),
      ),
    ).toEqual([13]);
  });

  test('an anchor inside a comment is not an element', () => {
    expect(extractLinkedMessageIds(`<!-- ${redirect('14')} -->`)).toEqual([]);
  });

  test('an anchor inside script raw text is not an element', () => {
    expect(extractLinkedMessageIds(`<script>var x = '${redirect('15')}';</script>`)).toEqual([]);
  });
});
