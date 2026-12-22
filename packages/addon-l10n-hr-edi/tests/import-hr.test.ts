import { describe, expect, test } from 'bun:test';

import {
  HR_CUSTOMIZATION_ID,
  HR_EDI_BUILDER,
  collectHrImportValues,
  getHrImportFileType,
  hrTaxExigibility,
  parseHrProfileId,
  retrieveHrRejectionReference,
} from '@odoo/addon-l10n-hr-edi';

describe('CIUS HR import file detection', () => {
  test('the Croatian customization id selects the HR builder', () => {
    expect(getHrImportFileType(HR_CUSTOMIZATION_ID)).toBe(HR_EDI_BUILDER);
    expect(HR_EDI_BUILDER).toBe('account.edi.xml.ubl_hr');
  });

  test('other or missing customization ids leave the choice to the base', () => {
    expect(getHrImportFileType('urn:cen.eu:en16931:2017')).toBeUndefined();
    expect(getHrImportFileType(null)).toBeUndefined();
    expect(getHrImportFileType('')).toBeUndefined();
  });
});

describe('CIUS HR import profile', () => {
  test('the profile id splits into process type and custom name', () => {
    expect(parseHrProfileId('P99:My process')).toEqual({
      processType: 'P99',
      customerDefinedProcessName: 'My process',
    });
    expect(parseHrProfileId('P10')).toEqual({
      processType: 'P10',
      customerDefinedProcessName: null,
    });
    expect(parseHrProfileId('P1')).toEqual({
      processType: 'P1',
      customerDefinedProcessName: null,
    });
    expect(parseHrProfileId('')).toBeUndefined();
    expect(parseHrProfileId(null)).toBeUndefined();
  });

  test('collected values carry the move fields and the addendum document id', () => {
    expect(collectHrImportValues('P99:My process', '2/1/1')).toEqual({
      toWrite: {
        l10n_hr_process_type: 'P99',
        l10n_hr_customer_defined_process_name: 'My process',
      },
      addendumFiscalizationNumber: '2/1/1',
    });
    expect(collectHrImportValues(null, null)).toEqual({
      toWrite: {},
      addendumFiscalizationNumber: null,
    });
  });
});

describe('CIUS HR import line tax exigibility', () => {
  test('the HR cash-basis node makes the tax on_payment', () => {
    expect(hrTaxExigibility(true)).toBe('on_payment');
    expect(hrTaxExigibility(false)).toBe('on_invoice');
  });
});

describe('CIUS HR rejection reference', () => {
  const xml = (reason: string): string =>
    `<?xml version="1.0"?><Invoice><cbc:StatusReasonCode>Rejected</cbc:StatusReasonCode><cac:Response><cbc:Status><cbc:StatusReason>${reason}</cbc:StatusReason></cbc:Status></cac:Response></Invoice>`;

  test('a document without the rejected marker returns Odoo False (null)', () => {
    expect(retrieveHrRejectionReference('<Invoice/>')).toBeNull();
    expect(
      retrieveHrRejectionReference(
        '<Invoice><cbc:StatusReasonCode>Approved</cbc:StatusReasonCode></Invoice>',
      ),
    ).toBeNull();
  });

  test('the electronic id after the marker is the original document', () => {
    expect(retrieveHrRejectionReference(xml('Electronic ID: 1234567 - wrong VAT'))).toEqual({
      originalDocumentId: '1234567',
      reason: 'Electronic ID: 1234567 - wrong VAT',
    });
  });

  test('the id is exactly seven characters, as in Odoo slicing', () => {
    expect(retrieveHrRejectionReference(xml('Electronic ID: 123456789'))).toMatchObject({
      originalDocumentId: '1234567',
    });
  });

  test('the marker without an electronic id is not_found', () => {
    expect(retrieveHrRejectionReference(xml('Rejected for another reason'))).toBe('not_found');
  });

  test('a missing StatusReason is not_found here (Odoo raises TypeError)', () => {
    expect(
      retrieveHrRejectionReference(
        '<Invoice><cbc:StatusReasonCode>Rejected</cbc:StatusReasonCode></Invoice>',
      ),
    ).toBe('not_found');
  });

  test('XML entities in the reason are decoded', () => {
    expect(
      retrieveHrRejectionReference(xml('Rejected &amp; Electronic ID: 1234567')),
    ).toMatchObject({ reason: 'Rejected & Electronic ID: 1234567' });
  });

  test('bytes are accepted like Odoo attachment raw content', () => {
    expect(
      retrieveHrRejectionReference(new TextEncoder().encode(xml('Electronic ID: 7654321'))),
    ).toMatchObject({ originalDocumentId: '7654321' });
  });
});
