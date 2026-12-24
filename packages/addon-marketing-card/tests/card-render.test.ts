// Ports of the card.campaign render field lists and dynamic element values.
// Odoo case: tests/test_campaign.py::test_campaign (:184-271) for the rendered
// values, ::test_empty_path (:273-285) and ::test_fetch_datetime (:287-320).
import { describe, expect, test } from 'bun:test';

import {
  CARD_RENDER_FIELDS,
  CARD_TEXT_ELEMENT_FIELDS,
  convertValueTimezone,
  naiveDateTimeInTimezone,
  resolveCardImageValue,
  resolveCardTextElement,
  resolveCardTextElements,
} from '../index';

describe('_get_render_fields (card_campaign.py:145-155)', () => {
  test('is the source list in order, including its sub_header_color entry', () => {
    expect(CARD_RENDER_FIELDS).toHaveLength(23);
    expect(CARD_RENDER_FIELDS[0]).toBe('body_html');
    expect(CARD_RENDER_FIELDS[17]).toBe('content_sub_header_color');
    expect(CARD_RENDER_FIELDS).not.toContain('content_sub_section1_color');
    expect(CARD_RENDER_FIELDS.at(-1)).toBe('card_template_id');
  });
});

describe('_get_card_element_values (card_campaign.py:490-527)', () => {
  test('the element field triples are the five text elements', () => {
    expect(CARD_TEXT_ELEMENT_FIELDS).toEqual([
      ['header', 'content_header', 'content_header_dyn', 'content_header_path'],
      ['sub_header', 'content_sub_header', 'content_sub_header_dyn', 'content_sub_header_path'],
      ['section', 'content_section', 'content_section_dyn', 'content_section_path'],
      [
        'sub_section1',
        'content_sub_section1',
        'content_sub_section1_dyn',
        'content_sub_section1_path',
      ],
      [
        'sub_section2',
        'content_sub_section2',
        'content_sub_section2_dyn',
        'content_sub_section2_path',
      ],
    ]);
  });

  test('a static element keeps its text', () => {
    expect(
      resolveCardTextElement({
        dynamic: false,
        text: 'Come and See',
        path: 'name',
        mapped: () => ['unused'],
      }),
    ).toBe('Come and See');
  });

  test('a dynamic element without a path is false (test_campaign.py:273-285)', () => {
    expect(
      resolveCardTextElement({
        dynamic: true,
        text: 'ignored',
        path: '',
        mapped: () => ['unused'],
      }),
    ).toBe(false);
  });

  test('a dynamic element takes the first mapped value', () => {
    expect(
      resolveCardTextElement({
        dynamic: true,
        text: false,
        path: 'name',
        mapped: (path) => (path === 'name' ? ['John'] : []),
      }),
    ).toBe('John');
  });

  test('an empty mapping is false and a failed lookup returns the path', () => {
    expect(
      resolveCardTextElement({
        dynamic: true,
        text: false,
        path: 'phone',
        mapped: () => [],
      }),
    ).toBe(false);
    expect(
      resolveCardTextElement({
        dynamic: true,
        text: false,
        path: 'state_id.name',
        mapped: () => {
          throw new Error('not accessible');
        },
      }),
    ).toBe('state_id.name');
  });

  test('test_campaign values: static header and section, dynamic partner fields', () => {
    const values = {
      name: ['John'],
      email: ['john93@trombino.scope'],
      phone: [],
    };
    expect(
      resolveCardTextElements({
        elements: {
          header: { dynamic: false, text: 'Come and See', path: false },
          sub_header: { dynamic: true, text: false, path: 'name' },
          section: { dynamic: false, text: 'Contact', path: false },
          sub_section1: { dynamic: true, text: false, path: 'email' },
          sub_section2: { dynamic: true, text: false, path: 'phone' },
        },
        mapped: (path) => values[path as keyof typeof values] ?? [],
      }),
    ).toEqual({
      header: 'Come and See',
      sub_header: 'John',
      section: 'Contact',
      sub_section1: 'john93@trombino.scope',
      sub_section2: false,
    });
  });
});

describe('timezone conversion (card_campaign.py:521-525)', () => {
  const frozen = new Date(Date.UTC(2020, 4, 5, 12, 0, 0));

  test('a naive datetime moves to the record timezone (test_campaign.py:287-320)', () => {
    expect(naiveDateTimeInTimezone(frozen, 'UTC')).toEqual(new Date(Date.UTC(2020, 4, 5, 12)));
    expect(naiveDateTimeInTimezone(frozen, 'Europe/Brussels')).toEqual(
      new Date(Date.UTC(2020, 4, 5, 14)),
    );
    expect(naiveDateTimeInTimezone(frozen, 'Asia/Tokyo')).toEqual(
      new Date(Date.UTC(2020, 4, 5, 21)),
    );
  });

  test('only Date values are converted, and only with a timezone', () => {
    expect(convertValueTimezone(frozen, false)).toBe(frozen);
    expect(convertValueTimezone('2020-05-05', 'Asia/Tokyo')).toBe('2020-05-05');
    expect(convertValueTimezone(frozen, 'Asia/Tokyo')).toEqual(new Date(Date.UTC(2020, 4, 5, 21)));
  });
});

describe('image element (card_campaign.py:494-498)', () => {
  test('requires a path, a record field and a mapped image', () => {
    expect(resolveCardImageValue(false, true, () => ['bin'])).toBe(false);
    expect(resolveCardImageValue('image_256', false, () => ['bin'])).toBe(false);
    expect(resolveCardImageValue('image_256', true, () => [])).toBe(false);
    expect(resolveCardImageValue('image_256', true, () => ['bin'])).toBe('bin');
  });
});
