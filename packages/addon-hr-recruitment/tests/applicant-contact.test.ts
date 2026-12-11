import { describe, expect, test } from 'bun:test';

import { computePartnerPhoneEmail, computePartnerPhoneSanitized } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_partner_phone_sanitized: :231-235, _compute_partner_phone_email:
// :238-244. _phone_format (phone_validation) is an input.

describe('computePartnerPhoneSanitized (_compute_partner_phone_sanitized, :231-235)', () => {
  test('the formatted number wins', () => {
    // :233-234: _phone_format(fname="partner_phone") or partner_phone
    expect(
      computePartnerPhoneSanitized({ formattedPhone: '+3212345678', partnerPhone: '12345678' }),
    ).toBe('+3212345678');
  });

  test('the raw phone is the fallback', () => {
    expect(computePartnerPhoneSanitized({ formattedPhone: null, partnerPhone: '123' })).toBe('123');
  });

  test('an empty format also falls back', () => {
    // Python's or treats '' as falsy.
    expect(computePartnerPhoneSanitized({ formattedPhone: '', partnerPhone: '123' })).toBe('123');
  });

  test('no phone stays null', () => {
    expect(computePartnerPhoneSanitized({ formattedPhone: null, partnerPhone: null })).toBeNull();
  });
});

describe('computePartnerPhoneEmail (_compute_partner_phone_email, :238-244)', () => {
  // The compute runs from message_new (:1000); no Odoo test asserts it
  // directly. test_recruitment.py:510-522 (test_applicant_modify_email_number)
  // covers the partner email/phone linkage through the inverse write.
  const base = {
    partnerId: null,
    partnerEmail: null,
    partnerPhone: null,
    emailFrom: 'old@example.com',
    currentPartnerPhone: '111',
  };

  test('without a partner nothing changes', () => {
    // :240-241: if not applicant.partner_id: continue
    expect(computePartnerPhoneEmail(base)).toEqual({
      emailFrom: 'old@example.com',
      partnerPhone: '111',
    });
  });

  test('a partner overwrites the email and fills an empty phone', () => {
    // :242-244.
    expect(
      computePartnerPhoneEmail({
        ...base,
        partnerId: 5n,
        partnerEmail: 'partner@example.com',
        partnerPhone: '222',
        currentPartnerPhone: null,
      }),
    ).toEqual({ emailFrom: 'partner@example.com', partnerPhone: '222' });
  });

  test('an existing phone is kept', () => {
    expect(
      computePartnerPhoneEmail({
        ...base,
        partnerId: 5n,
        partnerEmail: 'partner@example.com',
        partnerPhone: '222',
      }),
    ).toEqual({ emailFrom: 'partner@example.com', partnerPhone: '111' });
  });

  test('the partner email is copied even when empty', () => {
    // :242 assigns unconditionally.
    expect(
      computePartnerPhoneEmail({ ...base, partnerId: 5n, partnerEmail: null, partnerPhone: '222' }),
    ).toEqual({ emailFrom: null, partnerPhone: '111' });
  });
});
