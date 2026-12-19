import { describe, expect, test } from 'bun:test';

import {
  BOOTH_CATEGORY_DEFAULTS,
  BOOTH_STATES,
  computeContactEmail,
  computeContactName,
  computeContactPhone,
  computeIsAvailable,
  DEFAULT_BOOTH_STATE,
  searchIsAvailable,
} from '../index';

// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth/models/event_booth.py:24-56
//   odoo-old/addons/event_booth/models/event_booth_category.py:13-15
// Odoo tests: test_event_booth_internals.py

const customer = {
  name: 'Azure Interior',
  email: 'azure@example.com',
  phone: '+1 555 0100',
};

const customer2 = {
  name: 'Deco Addict',
  email: 'deco@example.com',
  phone: '+1 555 0199',
};

describe('event.booth contact computes (event_booth.py:30-46)', () => {
  test('an empty contact takes the partner value', () => {
    // test_event_booth_internals.py:34-42: a booth with the customer partner
    // gets the customer name, email and phone.
    expect(computeContactName(null, customer.name)).toBe(customer.name);
    expect(computeContactEmail(null, customer.email)).toBe(customer.email);
    expect(computeContactPhone(null, customer.phone)).toBe(customer.phone);
  });

  test('a filled contact is kept', () => {
    // test_event_booth_internals.py:44-50: a direct email write sticks and a
    // cleared phone stays empty; nothing syncs back to the partner.
    const newEmail = '"New Emails" <new.email@test.example.com';
    expect(computeContactEmail(newEmail, customer.email)).toBe(newEmail);
    expect(computeContactPhone(null, null)).toBeNull();
    expect(customer.email).toBe('azure@example.com');
  });

  test('a partner change fills only the empty fields', () => {
    // test_event_booth_internals.py:52-56: name and email are kept from the
    // first customer, the empty phone takes the second customer's.
    expect(computeContactName(customer.name, customer2.name)).toBe(customer.name);
    expect(computeContactEmail('"New Emails" <new.email@test.example.com', customer2.email)).toBe(
      '"New Emails" <new.email@test.example.com',
    );
    expect(computeContactPhone(null, customer2.phone)).toBe(customer2.phone);
  });
});

describe('event.booth availability (event_booth.py:48-56)', () => {
  test('only the available state is available', () => {
    expect(computeIsAvailable('available')).toBe(true);
    expect(computeIsAvailable('unavailable')).toBe(false);
  });

  test('the search maps in and not in to the state, value ignored', () => {
    // Odoo ignores the searched value: `value` is not an input here.
    expect(searchIsAvailable('in')).toEqual([['state', '=', 'available']]);
    expect(searchIsAvailable('not in')).toEqual([['state', '=', 'unavailable']]);
    expect(searchIsAvailable('=')).toBeNull();
    expect(searchIsAvailable('!=')).toBeNull();
  });
});

describe('event.booth and event.booth.category defaults', () => {
  test('the state selection and default', () => {
    // event_booth.py:24-27
    expect(BOOTH_STATES).toEqual(['available', 'unavailable']);
    expect(DEFAULT_BOOTH_STATE).toBe('available');
  });

  test('the category defaults', () => {
    // event_booth_category.py:13-15
    expect(BOOTH_CATEGORY_DEFAULTS).toEqual({ active: true, sequence: 10 });
  });
});
