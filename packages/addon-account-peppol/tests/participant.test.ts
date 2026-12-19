import { describe, expect, test } from 'bun:test';

import {
  INVOICE_RESPONSE_CUSTOMISATION_ID,
  checkDocumentTypeSupport,
  checkPeppolParticipantExists,
  computePeppolVerificationState,
  computeResponseSupport,
  getAcceptedFormats,
  getLookupFormatsString,
  getSupportedDocuments,
} from '../index';

const BIS3 = 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0';
const NLCIUS = 'urn:cen.eu:en16931:2017#compliant#urn:fdc:nen.nl:nlcius:v1.0';

const participant = {
  identifier: '0208:0428759497',
  services: [
    {
      href: 'http://smp.example/iso6523-actorid-upis%3A%3A0208%3A0428759497',
      document_id: `busdox-docid-qns::urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##${BIS3}::2.1`,
      formats: [BIS3],
    },
    {
      href: 'http://smp.example/other',
      document_id: 'busdox-docid-qns::other',
      formats: [NLCIUS],
    },
  ],
};

describe('Peppol participant', () => {
  test('the identifier comparison is case insensitive', () => {
    expect(checkPeppolParticipantExists(participant, '0208:0428759497')).toBe(true);
    expect(
      checkPeppolParticipantExists({ ...participant, identifier: '0208:ABC' }, '0208:abc'),
    ).toBe(true);
    expect(checkPeppolParticipantExists(participant, '0208:0000000000')).toBe(false);
  });

  test('hermes-belgium pre-registered companies are not participants', () => {
    // res_partner.py:131-134: Belgian companies are pre-registered on
    // hermes-belgium but are not real Peppol participants.
    expect(
      checkPeppolParticipantExists(
        {
          identifier: '0208:0428759497',
          services: [{ href: 'http://hermes-belgium.example/service' }],
        },
        '0208:0428759497',
      ),
    ).toBe(false);
  });

  test('response support needs a valid partner with the ApplicationResponse service', () => {
    expect(computeResponseSupport('valid', [INVOICE_RESPONSE_CUSTOMISATION_ID])).toBe(true);
    expect(computeResponseSupport('valid', ['other'])).toBe(false);
    expect(computeResponseSupport('not_valid', [INVOICE_RESPONSE_CUSTOMISATION_ID])).toBe(false);
    expect(computeResponseSupport('valid', null)).toBe(false);
  });

  test('supported documents and accepted formats are flattened over services', () => {
    expect(getSupportedDocuments(participant)).toHaveLength(2);
    expect([...getAcceptedFormats(participant)].sort()).toEqual([BIS3, NLCIUS].sort());
  });

  test('document type support checks the customization id inside the document id', () => {
    expect(checkDocumentTypeSupport(getSupportedDocuments(participant), BIS3)).toBe(true);
    expect(checkDocumentTypeSupport(getSupportedDocuments(participant), 'missing')).toBe(false);
  });

  test('the lookup formats string joins customization ids and the response format', () => {
    expect(getLookupFormatsString({ ubl_bis3: BIS3 })).toBe(
      `${BIS3},urn:fdc:peppol.eu:poacc:trns:invoice_response:3`,
    );
    expect(getLookupFormatsString({ ubl_bis3: undefined })).toBe(
      'urn:fdc:peppol.eu:poacc:trns:invoice_response:3',
    );
  });

  test('verification state', () => {
    const base = {
      routingIdentifier: '0208:0428759497',
      invoiceEdiFormat: 'ubl_bis3',
      peppolFormats: ['ubl_bis3', 'nlcius'],
      customizationIds: { ubl_bis3: BIS3, nlcius: NLCIUS },
    };
    // res_partner.py:271-272: no identifier or a non-Peppol format.
    expect(computePeppolVerificationState({ ...base, routingIdentifier: null })).toBe(
      'not_verified',
    );
    expect(computePeppolVerificationState({ ...base, invoiceEdiFormat: 'facturx' })).toBe(
      'not_verified',
    );
    // res_partner.py:284-285: the lookup found nothing.
    expect(computePeppolVerificationState({ ...base, participantInfo: null })).toBe('not_valid');
    // res_partner.py:296-298: on Peppol but not for this document type.
    expect(
      computePeppolVerificationState({
        ...base,
        participantInfo: { ...participant, services: [] },
      }),
    ).toBe('not_valid_format');
    // res_partner.py:300: accepted.
    expect(computePeppolVerificationState({ ...base, participantInfo: participant })).toBe('valid');
    // A partner that only accepts NLCIUS is not valid for ubl_bis3.
    expect(
      computePeppolVerificationState({
        ...base,
        participantInfo: { ...participant, services: [{ formats: [NLCIUS] }] },
      }),
    ).toBe('not_valid_format');
  });
});
