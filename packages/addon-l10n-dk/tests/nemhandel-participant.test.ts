import { describe, expect, test } from 'bun:test';

import {
  NEMHANDEL_PROXY_ORIGINS,
  nemhandelLookupEndpoint,
  nemhandelLookupPlan,
  nemhandelParticipantEndpoint,
  nemhandelParticipantExists,
  nemhandelParticipantHash,
  nemhandelSmlZone,
  nemhandelSmpHost,
  nemhandelSmpUrl,
  nemhandelSupportedDocuments,
  nemhandelVerificationState,
  quotePlus,
} from '../index';

const PARTICIPANT = '0184:12345674';
const HASH = '942bd026da9ab389939228e94fd6f07e';

describe('Nemhandel participant urls', () => {
  test('quotePlus matches Python: colon encoded, spaces as +', () => {
    expect(quotePlus('iso6523-actorid-upis::0184:12345674')).toBe(
      'iso6523-actorid-upis%3A%3A0184%3A12345674',
    );
    expect(quotePlus('a b')).toBe('a+b');
    expect(quotePlus("!'()*")).toBe('%21%27%28%29%2A');
  });

  test('the participant hash is md5 of the lowercased identification', () => {
    expect(nemhandelParticipantHash(PARTICIPANT)).toBe(HASH);
    expect(nemhandelParticipantHash('0184:ABCDEF')).toBe(nemhandelParticipantHash('0184:abcdef'));
    expect(nemhandelParticipantEndpoint(PARTICIPANT)).toBe(
      'iso6523-actorid-upis%3A%3A0184%3A12345674',
    );
  });

  test('the SML zone is demo only in test mode', () => {
    expect(nemhandelSmlZone('test')).toBe('edel.sml-demo.dataudveksling.dk');
    expect(nemhandelSmlZone('prod')).toBe('edel.sml.dataudveksling.dk');
    expect(nemhandelSmlZone('demo')).toBe('edel.sml.dataudveksling.dk');
  });

  test('the direct SMP url follows the Odoo template', () => {
    expect(nemhandelSmpUrl({ ediIdentification: PARTICIPANT, ediMode: 'prod' })).toBe(
      `http://B-${HASH}.iso6523-actorid-upis.edel.sml.dataudveksling.dk/iso6523-actorid-upis%3A%3A0184%3A12345674`,
    );
    expect(nemhandelSmpUrl({ ediIdentification: PARTICIPANT, ediMode: 'test' })).toContain(
      '.edel.sml-demo.dataudveksling.dk/',
    );
  });

  test('the proxy lookup endpoint is urlencoded', () => {
    expect(
      nemhandelLookupEndpoint({
        origin: NEMHANDEL_PROXY_ORIGINS.prod,
        ediIdentification: PARTICIPANT,
        ediMode: 'prod',
      }),
    ).toBe(
      'https://nemhandel.api.odoo.com/api/peppol/1/lookup?peppol_identifier=0184%3A12345674&zone=edel.sml.dataudveksling.dk',
    );
    expect(NEMHANDEL_PROXY_ORIGINS).toEqual({
      prod: 'https://nemhandel.api.odoo.com',
      test: 'https://nemhandel.test.odoo.com',
      demo: 'demo',
    });
  });

  test('demo mode never performs a lookup', () => {
    expect(nemhandelLookupPlan({ ediIdentification: PARTICIPANT, ediMode: 'demo' })).toBeNull();
    expect(nemhandelLookupPlan({ ediIdentification: PARTICIPANT, ediMode: 'test' })?.origin).toBe(
      'https://nemhandel.test.odoo.com',
    );
  });
});

describe('Nemhandel participant existence', () => {
  const info = (identifier: string, href: string | null) => ({
    identifier,
    services: href === null ? [] : [{ href }],
  });

  test('matches the identifier case-insensitively and the SMP host', () => {
    expect(nemhandelSmpHost('prod')).toBe('smp.nemhandel.dk');
    expect(nemhandelSmpHost('test')).toBe('smp-demo.nemhandel.dk');
    expect(
      nemhandelParticipantExists({
        participantInfo: info('0184:ABC', 'https://smp.nemhandel.dk/api'),
        ediIdentification: '0184:abc',
        ediMode: 'prod',
      }),
    ).toBe(true);
  });

  test('rejects a wrong host, a missing service and a missing info', () => {
    expect(
      nemhandelParticipantExists({
        participantInfo: info('0184:abc', 'https://smp-demo.nemhandel.dk/api'),
        ediIdentification: '0184:abc',
        ediMode: 'prod',
      }),
    ).toBe(false);
    expect(
      nemhandelParticipantExists({
        participantInfo: info('0184:abc', null),
        ediIdentification: '0184:abc',
        ediMode: 'prod',
      }),
    ).toBe(false);
    expect(
      nemhandelParticipantExists({
        participantInfo: null,
        ediIdentification: '0184:abc',
        ediMode: 'prod',
      }),
    ).toBe(false);
    expect(
      nemhandelParticipantExists({
        participantInfo: info('0184:abc', 'not a url'),
        ediIdentification: '0184:abc',
        ediMode: 'prod',
      }),
    ).toBe(false);
  });
});

describe('Nemhandel verification state', () => {
  const base = {
    identifierType: '0184',
    identifierValue: '12345674',
    invoiceEdiFormat: 'oioubl_21',
    participantInfo: {
      identifier: '0184:12345674',
      services: [{ href: 'https://smp.nemhandel.dk/x' }],
    },
    ediMode: 'prod' as const,
  };

  test('missing fields or a non-OIOUBL format are not verified', () => {
    expect(nemhandelVerificationState({ ...base, identifierType: null })).toBe('not_verified');
    expect(nemhandelVerificationState({ ...base, identifierValue: null })).toBe('not_verified');
    expect(nemhandelVerificationState({ ...base, invoiceEdiFormat: 'ubl_bis3' })).toBe(
      'not_verified',
    );
  });

  test('a missing lookup is not valid, a match is valid', () => {
    expect(nemhandelVerificationState({ ...base, participantInfo: null })).toBe('not_valid');
    expect(nemhandelVerificationState(base)).toBe('valid');
    expect(
      nemhandelVerificationState({
        ...base,
        participantInfo: { identifier: '0184:99999999', services: [] },
      }),
    ).toBe('not_valid');
  });

  test('supported documents keep only service document ids', () => {
    expect(
      nemhandelSupportedDocuments({
        services: [
          { href: 'a', document_id: 'doc-a' },
          { href: 'b', document_id: null },
          { href: 'c' },
          { href: 'd', document_id: 'doc-d' },
        ],
      }),
    ).toEqual(['doc-a', 'doc-d']);
    expect(nemhandelSupportedDocuments(null)).toEqual([]);
  });
});
