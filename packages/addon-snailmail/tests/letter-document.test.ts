import { describe, expect, test } from 'bun:test';

import {
  ATTACHMENT_ERROR_MESSAGE,
  buildPostalAddress,
  INVALID_RECIPIENT_NAME_MESSAGE,
  planLetterDocument,
  resolveRecipientName,
} from '@odoo/addon-snailmail';

// Source: odoo-old/addons/snailmail/models/snailmail_letter.py:217-338.
const partner = {
  name: 'Test Partner',
  street: 'Test Street 1',
  zip: '1234',
  city: 'Test City',
  stateCode: 'ZH',
  countryCode: 'CH',
};
const companyPartner = {
  name: 'My Company',
  street: 'Company Street 2',
  zip: '9999',
  city: 'Company City',
  countryCode: 'CH',
};
const baseInput = {
  letterId: 5,
  resModel: 'res.partner',
  resId: 9,
  contactAddress: 'Test Partner\nTest Street 1\n1234 Test City\nSwitzerland',
  partner,
  companyPartner,
};

describe('resolveRecipientName', () => {
  test('uses the partner name, else its parent company name', () => {
    // :241-242.
    expect(resolveRecipientName({ name: 'Contact', parentName: 'Company' })).toBe('Contact');
    expect(resolveRecipientName({ name: null, parentName: 'Company' })).toBe('Company');
    expect(resolveRecipientName({ name: null, parentName: null })).toBeNull();
    expect(resolveRecipientName({ name: '', parentName: 'Company' })).toBe('Company');
  });
});

describe('buildPostalAddress', () => {
  test('maps the partner fields to the address dict', () => {
    // :250-279.
    expect(buildPostalAddress(partner)).toEqual({
      name: 'Test Partner',
      street: 'Test Street 1',
      street2: null,
      zip: '1234',
      state: 'ZH',
      city: 'Test City',
      countryCode: 'CH',
    });
  });

  test('keeps missing values as null', () => {
    expect(buildPostalAddress({ name: 'X' })).toEqual({
      name: 'X',
      street: null,
      street2: null,
      zip: null,
      state: null,
      city: null,
      countryCode: null,
    });
  });
});

describe('planLetterDocument', () => {
  test('an estimate sends one page and no attachment', () => {
    // :282-284.
    const plan = planLetterDocument({ ...baseInput, route: 'estimate' });
    expect(plan).toEqual({
      kind: 'document',
      document: {
        letterId: 5,
        resModel: 'res.partner',
        resId: 9,
        contactAddress: baseInput.contactAddress,
        address: {
          name: 'Test Partner',
          street: 'Test Street 1',
          street2: null,
          zip: '1234',
          state: 'ZH',
          city: 'Test City',
          countryCode: 'CH',
        },
        returnAddress: {
          name: 'My Company',
          street: 'Company Street 2',
          street2: null,
          zip: '9999',
          state: null,
          city: 'Company City',
          countryCode: 'CH',
        },
        pages: 1,
      },
    });
  });

  test('a print adds the logo, the pdf and the page count placeholder', () => {
    // :286-303.
    const plan = planLetterDocument({
      ...baseInput,
      route: 'print',
      attachment: { rawBase64: 'JVBERi0=', pageCount: 2 },
      companyLogoBase64: 'iVBORw0KGgo=',
    });
    expect(plan).toEqual({
      kind: 'document',
      document: {
        letterId: 5,
        resModel: 'res.partner',
        resId: 9,
        contactAddress: baseInput.contactAddress,
        address: {
          name: 'Test Partner',
          street: 'Test Street 1',
          street2: null,
          zip: '1234',
          state: 'ZH',
          city: 'Test City',
          countryCode: 'CH',
        },
        returnAddress: {
          name: 'My Company',
          street: 'Company Street 2',
          street2: null,
          zip: '9999',
          state: null,
          city: 'Company City',
          countryCode: 'CH',
        },
        companyLogo: 'iVBORw0KGgo=',
        pdfBin: 'JVBERi0=',
        pages: false,
      },
    });
  });

  test('a missing logo is False, as in the source', () => {
    const plan = planLetterDocument({
      ...baseInput,
      route: 'print',
      attachment: { rawBase64: 'JVBERi0=' },
      companyLogoBase64: null,
    });
    expect(plan.kind).toBe('document');
    if (plan.kind === 'document') {
      expect(plan.document.companyLogo).toBe(false);
    }
  });

  test('the DIN 5008 layout sets rightaddress to 0', () => {
    // :304-308.
    const plan = planLetterDocument({
      ...baseInput,
      route: 'print',
      attachment: { rawBase64: 'JVBERi0=' },
      externalReportLayoutIsDin5008: true,
    });
    expect(plan.kind).toBe('document');
    if (plan.kind === 'document') {
      expect(plan.document.rightaddress).toBe(0);
    }
  });

  test('a print without attachment plans the attachment error', () => {
    // :294-301.
    expect(planLetterDocument({ ...baseInput, route: 'print', attachment: null })).toEqual({
      kind: 'error',
      state: 'error',
      errorCode: 'ATTACHMENT_ERROR',
      infoMsg: ATTACHMENT_ERROR_MESSAGE,
    });
  });

  test('a missing recipient name plans the required fields error', () => {
    // :243-248.
    expect(
      planLetterDocument({
        ...baseInput,
        partner: { ...partner, name: null },
        route: 'estimate',
      }),
    ).toEqual({
      kind: 'error',
      state: 'error',
      errorCode: 'MISSING_REQUIRED_FIELDS',
      infoMsg: INVALID_RECIPIENT_NAME_MESSAGE,
    });
  });

  test('the parent company name is used for the address when the partner has none', () => {
    const plan = planLetterDocument({
      ...baseInput,
      partner: { ...partner, name: null, parentName: 'Parent Company' },
      route: 'estimate',
    });
    expect(plan.kind).toBe('document');
    if (plan.kind === 'document') {
      expect(plan.document.address.name).toBe('Parent Company');
    }
  });
});
