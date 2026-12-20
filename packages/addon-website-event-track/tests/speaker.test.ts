import { describe, expect, test } from 'bun:test';
import {
  computeContactEmail,
  computeContactPhone,
  computePartnerBiography,
  computePartnerCompanyName,
  computePartnerEmail,
  computePartnerFunction,
  computePartnerImage,
  computePartnerName,
  computePartnerPhone,
  computePartnerTagLine,
} from '../index';

// Mirrors odoo-old/addons/website_event_track/tests/test_track_internals.py
// TestTrackData.test_track_partner_sync.
const customer = {
  name: 'Customer',
  email: 'customer@example.com',
  phone: '0456001122',
  websiteDescription: '<p>UserInput</p>',
  function: 'Engineer',
  parentName: 'Parent Co',
  isCompany: false,
  image256: 'base64-image',
};

describe('speaker computes', () => {
  test('empty values take the partner values', () => {
    expect(computePartnerName({ partner: customer, current: null })).toBe('Customer');
    expect(computePartnerEmail({ partner: customer, current: null })).toBe('customer@example.com');
    expect(computePartnerPhone({ partner: customer, current: null })).toBe('0456001122');
    expect(computePartnerBiography({ partner: customer, current: null })).toBe('<p>UserInput</p>');
    expect(computePartnerFunction({ partner: customer, current: null })).toBe('Engineer');
    expect(computePartnerImage({ partner: customer, current: null })).toBe('base64-image');
  });

  test('user values win over the partner', () => {
    expect(computePartnerName({ partner: customer, current: 'Nibbler In Space' })).toBe(
      'Nibbler In Space',
    );
    const testEmail = '"Nibbler In Space" <nibbler@futurama.example.com>';
    expect(computePartnerEmail({ partner: customer, current: testEmail })).toBe(testEmail);
    expect(computePartnerPhone({ partner: customer, current: '0999' })).toBe('0999');
  });

  test('a void biography is replaced by a non-empty partner description', () => {
    expect(computePartnerBiography({ partner: customer, current: '<p><br/></p>' })).toBe(
      '<p>UserInput</p>',
    );
    expect(computePartnerBiography({ partner: customer, current: '<p>Mine</p>' })).toBe(
      '<p>Mine</p>',
    );
  });

  test('company name: company name, else parent when empty', () => {
    expect(
      computePartnerCompanyName({
        partner: { ...customer, isCompany: true, name: 'Acme' },
        current: null,
      }),
    ).toBe('Acme');
    expect(computePartnerCompanyName({ partner: customer, current: null })).toBe('Parent Co');
    expect(computePartnerCompanyName({ partner: customer, current: 'Mine' })).toBe('Mine');
  });

  test('contact fields always follow the partner', () => {
    expect(computeContactEmail({ partner: customer, current: 'mine@example.com' })).toBe(
      'customer@example.com',
    );
    expect(computeContactPhone({ partner: customer, current: '0999' })).toBe('0456001122');
    expect(computeContactEmail({ partner: null, current: 'mine@example.com' })).toBe(
      'mine@example.com',
    );
  });

  test('tag line combinations', () => {
    expect(
      computePartnerTagLine({ partnerName: null, partnerFunction: null, partnerCompanyName: null }),
    ).toBeNull();
    expect(
      computePartnerTagLine({
        partnerName: 'A',
        partnerFunction: 'Dev',
        partnerCompanyName: 'Acme',
      }),
    ).toBe('A, Dev at Acme');
    expect(
      computePartnerTagLine({ partnerName: 'A', partnerFunction: 'Dev', partnerCompanyName: null }),
    ).toBe('A, Dev');
    expect(
      computePartnerTagLine({
        partnerName: 'A',
        partnerFunction: null,
        partnerCompanyName: 'Acme',
      }),
    ).toBe('A from Acme');
    expect(
      computePartnerTagLine({ partnerName: 'A', partnerFunction: null, partnerCompanyName: null }),
    ).toBe('A');
  });
});
