import { describe, expect, test } from 'bun:test';

import {
  convertRegistrationValue,
  escapeMarkup,
  getLeadContactFields,
  getLeadDescription,
  getLeadDescriptionFields,
  getLeadDescriptionRegistration,
  getLeadGrouping,
  getLeadTrackedValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_registration.py.

describe('field lists (event_registration.py:372-384)', () => {
  test('contact fields are name, email, phone and partner', () => {
    expect(getLeadContactFields()).toEqual(['name', 'email', 'phone', 'partner_id']);
  });

  test('description fields are name, email and phone', () => {
    expect(getLeadDescriptionFields()).toEqual(['name', 'email', 'phone']);
  });
});

describe('getLeadDescriptionRegistration (event_registration.py:301-308)', () => {
  test('the line shows the name, then email and phone joined by a dash', () => {
    expect(
      getLeadDescriptionRegistration({
        name: 'My Customer',
        partner: null,
        email: 'customer@test.example.com',
        phone: '0456000000',
      }),
    ).toBe('<li>My Customer (customer@test.example.com - 0456000000)</li>');
  });

  test('the partner name is the fallback when the name is empty', () => {
    expect(
      getLeadDescriptionRegistration({
        name: null,
        partner: { name: 'Partner Name' },
        email: null,
        phone: null,
      }),
    ).toBe('<li>Partner Name ()</li>');
  });

  test('the email is the last fallback', () => {
    expect(
      getLeadDescriptionRegistration({
        name: null,
        partner: null,
        email: 'only@test.example.com',
        phone: null,
      }),
    ).toBe('<li>only@test.example.com (only@test.example.com)</li>');
  });

  test('the suffix follows the details in parentheses', () => {
    expect(
      getLeadDescriptionRegistration(
        { name: 'A', partner: null, email: 'a@x', phone: null },
        { lineSuffix: '(updated)' },
      ),
    ).toBe('<li>A (a@x) (updated)</li>');
  });

  test('markupsafe escapes the interpolated values', () => {
    expect(escapeMarkup(`A & B <x> "q" 'z'`)).toBe('A &amp; B &lt;x&gt; &#34;q&#34; &#39;z&#39;');
    expect(
      getLeadDescriptionRegistration({
        name: 'A & B',
        partner: null,
        email: null,
        phone: null,
      }),
    ).toBe('<li>A &amp; B ()</li>');
  });
});

describe('getLeadDescription (event_registration.py:280-299)', () => {
  const registrations = [
    { name: 'First', partner: null, email: 'first@x', phone: null },
    { name: 'Second', partner: null, email: null, phone: '0456' },
  ];

  test('the prefix is followed by a line break and an ordered list', () => {
    expect(getLeadDescription(registrations, { prefix: 'Participants' })).toBe(
      'Participants<br/><ol><li>First (first@x)</li><li>Second (0456)</li></ol>',
    );
  });

  test('lineCounter false switches to an unordered list', () => {
    expect(getLeadDescription(registrations, { lineCounter: false })).toBe(
      '<br/><ul><li>First (first@x)</li><li>Second (0456)</li></ul>',
    );
  });

  test('the suffix applies to every line', () => {
    expect(getLeadDescription(registrations, { lineSuffix: '(updated)' })).toBe(
      '<br/><ol><li>First (first@x) (updated)</li><li>Second (0456) (updated)</li></ol>',
    );
  });
});

describe('convertRegistrationValue (event_registration.py:392-398)', () => {
  test('a many2one keeps its id', () => {
    expect(convertRegistrationValue({ id: 7n }, 'many2one')).toBe(7n);
    expect(convertRegistrationValue(7n, 'many2one')).toBe(7n);
  });

  test('a many2many or one2many keeps its id list', () => {
    expect(convertRegistrationValue([{ id: 1n }, 2n], 'many2many')).toEqual([1n, 2n]);
    expect(convertRegistrationValue([{ id: 3n }], 'one2many')).toEqual([3n]);
  });

  test('other field types are unchanged', () => {
    expect(convertRegistrationValue('text', 'char')).toBe('text');
    expect(convertRegistrationValue(false, null)).toBe(false);
  });
});

describe('getLeadTrackedValues (event_registration.py:310-328)', () => {
  test('the union of contact and description fields is tracked per registration', () => {
    const tracked = getLeadTrackedValues([
      { id: 1n, values: { name: 'A', email: 'a@x', phone: '1', partner_id: 7n } },
    ]);
    expect(tracked.get(1n)).toEqual({ name: 'A', email: 'a@x', phone: '1', partner_id: 7n });
  });

  test('only the tracked fields are kept', () => {
    const tracked = getLeadTrackedValues(
      [{ id: 1n, values: { partner_id: { id: 7n }, answer_ids: [{ id: 2n }, { id: 3n }] } }],
      { answer_ids: 'one2many' },
    );
    expect(tracked.get(1n)?.partner_id).toBe(7n);
    expect(tracked.get(1n)?.answer_ids).toBeUndefined();
  });
});

describe('getLeadGrouping (event_registration.py:330-366)', () => {
  const registrations = [
    { id: 1n, eventId: 1n, createDate: 'd1' },
    { id: 2n, eventId: 1n, createDate: 'd1' },
    { id: 3n, eventId: 1n, createDate: 'd2' },
    { id: 4n, eventId: 2n, createDate: 'd1' },
  ];

  test('registrations are grouped by event then create date and intersected per rule', () => {
    const grouping = getLeadGrouping(
      registrations,
      [{ id: 5n }, { id: 6n }],
      [
        { ruleId: 5n, registrations: [registrations[0], registrations[2], registrations[1]] },
        { ruleId: 6n, registrations: [registrations[1], registrations[3]] },
      ],
    );
    expect(
      grouping
        .get(5n)
        ?.map((group) => [
          group.eventId,
          group.createDate,
          group.registrations.map((registration) => registration.id),
        ]),
    ).toEqual([
      [1n, 'd1', [1n, 2n]],
      [1n, 'd2', [3n]],
      [2n, 'd1', []],
    ]);
    expect(
      grouping.get(6n)?.map((group) => group.registrations.map((registration) => registration.id)),
    ).toEqual([[2n], [], [4n]]);
  });

  test('each rule registrations are sorted by id inside a group', () => {
    const grouping = getLeadGrouping(
      registrations,
      [{ id: 5n }],
      [{ ruleId: 5n, registrations: [registrations[1], registrations[0]] }],
    );
    expect(grouping.get(5n)?.[0].registrations.map((registration) => registration.id)).toEqual([
      1n,
      2n,
    ]);
  });
});
