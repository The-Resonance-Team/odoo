import { describe, expect, test } from 'bun:test';

import { computeEmailFrom, computePhone } from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_email_from :450-454 with _get_partner_email_update :680-697
//   _compute_phone      :469-473 with _get_partner_phone_update :699-717

describe('computeEmailFrom', () => {
  test('no partner email keeps the lead email', () => {
    expect(computeEmailFrom({ emailFrom: 'me@lead.test', partnerEmail: null })).toBe(
      'me@lead.test',
    );
  });

  test('a partner email fills an empty lead email', () => {
    expect(computeEmailFrom({ emailFrom: null, partnerEmail: 'p@partner.test' })).toBe(
      'p@partner.test',
    );
  });

  test('equal raw emails never update', () => {
    expect(
      computeEmailFrom({
        emailFrom: 'same@test',
        partnerEmail: 'same@test',
        emailFromNormalized: 'other@test',
        partnerEmailNormalized: 'same@test',
      }),
    ).toBe('same@test');
  });

  test('emails equal after normalization keep the lead email', () => {
    expect(
      computeEmailFrom({
        emailFrom: 'Alice@Example.com',
        partnerEmail: 'alice@example.com',
        emailFromNormalized: 'alice@example.com',
        partnerEmailNormalized: 'alice@example.com',
      }),
    ).toBe('Alice@Example.com');
  });

  test('emails different after normalization take the partner email', () => {
    expect(
      computeEmailFrom({
        emailFrom: 'alice@example.com',
        partnerEmail: 'bob@example.com',
        emailFromNormalized: 'alice@example.com',
        partnerEmailNormalized: 'bob@example.com',
      }),
    ).toBe('bob@example.com');
  });

  test('without normalization the raw values are compared', () => {
    // Documented gap: tools.email_normalize is the caller's.
    expect(
      computeEmailFrom({ emailFrom: 'Alice@Example.com', partnerEmail: 'alice@example.com' }),
    ).toBe('alice@example.com');
  });

  test('an empty normalized value falls back to the raw value', () => {
    expect(
      computeEmailFrom({
        emailFrom: 'lead@test',
        partnerEmail: 'partner@test',
        emailFromNormalized: '',
        partnerEmailNormalized: null,
      }),
    ).toBe('partner@test');
  });
});

describe('computePhone', () => {
  test('no partner phone keeps the lead phone', () => {
    expect(computePhone({ phone: '+1 555', partnerPhone: null })).toBe('+1 555');
  });

  test('a partner phone fills an empty lead phone', () => {
    expect(computePhone({ phone: null, partnerPhone: '+1 777' })).toBe('+1 777');
  });

  test('equal raw phones never update', () => {
    expect(
      computePhone({
        phone: '+1 555',
        partnerPhone: '+1 555',
        phoneFormatted: '+1 999',
        partnerPhoneFormatted: '+1 555',
      }),
    ).toBe('+1 555');
  });

  test('phones equal after formatting keep the lead phone', () => {
    expect(
      computePhone({
        phone: '555-0100',
        partnerPhone: '+1 555 0100',
        phoneFormatted: '+1 555 0100',
        partnerPhoneFormatted: '+1 555 0100',
      }),
    ).toBe('555-0100');
  });

  test('phones different after formatting take the partner phone', () => {
    expect(
      computePhone({
        phone: '555-0100',
        partnerPhone: '+1 555 0200',
        phoneFormatted: '+1 555 0100',
        partnerPhoneFormatted: '+1 555 0200',
      }),
    ).toBe('+1 555 0200');
  });

  test('without formatting the raw values are compared', () => {
    // Documented gap: phone_validation formatting is the caller's.
    expect(computePhone({ phone: '555-0100', partnerPhone: '+1 555 0100' })).toBe('+1 555 0100');
  });
});
