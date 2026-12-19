import { describe, expect, test } from 'bun:test';

import {
  buildCertificateChain,
  extractAndFilterChain,
  parseCertificateContent,
  parseCertificatePem,
  parsePemCertificateBundle,
  planMissingCaValues,
  selectIssuerCertificate,
  type Pkcs12Decoder,
} from '../index';
import { fixture, fixtureText } from './fixtures';

const INTERMEDIATE_SERIAL = '424966675446005400625823210654737454937478678565';
const ROOT_SERIAL = '11020326622635005892633709614595665478846658876';

function commonNames(pems: readonly (string | null)[]): (string | null)[] {
  return pems.map((pem) => (pem ? parseCertificatePem(pem).subjectCommonName : null));
}

// The runtime has no PKCS12 decoder; tests inject this fake to exercise the
// Odoo attempt order (docs/diff/certificate.md marks the real decoding a gap).
const decodePkcs12: Pkcs12Decoder = () => ({
  leafPem: fixtureText('leaf.pem'),
  additionalPems: [fixtureText('int.pem')],
  keyPem: fixtureText('leaf.key'),
});

describe('PEM bundles', () => {
  test('moves the certificate matching the private key to the front', () => {
    expect(commonNames(parsePemCertificateBundle(fixture('bundle.pem')))).toEqual([
      'Test Leaf',
      'Test Intermediate CA',
      'Test Root CA',
    ]);
  });

  test('keeps the original order without a private key', () => {
    expect(commonNames(parsePemCertificateBundle(fixture('chain-only.pem')))).toEqual([
      'Test Intermediate CA',
      'Test Root CA',
    ]);
  });

  test('a missing certificate is an error', () => {
    expect(() => parsePemCertificateBundle('no certificate')).toThrow();
  });
});

describe('content format detection', () => {
  test('detects DER, PEM and PKCS12 in Odoo order', () => {
    const der = parseCertificateContent(fixture('leaf.der'));
    expect(der.format).toBe('der');
    expect(commonNames([der.leafPem])).toEqual(['Test Leaf']);

    const pem = parseCertificateContent(fixture('bundle.pem'));
    expect(pem.format).toBe('pem');
    expect(pem.additionalPems).toHaveLength(2);

    const pkcs12 = parseCertificateContent(fixture('cert.pfx'), 'example', decodePkcs12);
    expect(pkcs12.format).toBe('pkcs12');
    expect(commonNames([pkcs12.leafPem])).toEqual(['Test Leaf']);
  });

  test('PKCS12 without a caller decoder is the documented gap', () => {
    expect(parseCertificateContent(fixture('cert.pfx'), 'example')).toEqual({
      leafPem: null,
      additionalPems: [],
      format: null,
    });
  });

  test('unreadable content yields null fields', () => {
    expect(parseCertificateContent(new TextEncoder().encode('garbage'))).toEqual({
      leafPem: null,
      additionalPems: [],
      format: null,
    });
  });
});

describe('chain extraction', () => {
  test('follows AKI to SKI from leaf to root', () => {
    expect(commonNames(extractAndFilterChain(fixture('bundle.pem')))).toEqual([
      'Test Leaf',
      'Test Intermediate CA',
      'Test Root CA',
    ]);
  });

  test('drops certificates outside the leaf chain', () => {
    expect(commonNames(extractAndFilterChain(fixture('unrelated-bundle.pem')))).toEqual([
      'Test Leaf',
    ]);
  });

  test('an unreadable bundle is [null]', () => {
    expect(extractAndFilterChain(new TextEncoder().encode('garbage'))).toEqual([null]);
  });
});

describe('missing CA planning', () => {
  test('plans archived CA values for a new chain', () => {
    const chain = extractAndFilterChain(fixture('bundle.pem'));
    expect(planMissingCaValues(chain, [], 7)).toEqual([
      {
        name: 'Test Intermediate CA (CA)',
        companyId: 7,
        serialNumber: INTERMEDIATE_SERIAL,
        subjectCommonName: 'Test Intermediate CA',
        content: parseCertificatePem(fixtureText('int.pem')).pem,
        scope: 'ca',
        active: false,
      },
      {
        name: 'Test Root CA (CA)',
        companyId: 7,
        serialNumber: ROOT_SERIAL,
        subjectCommonName: 'Test Root CA',
        content: parseCertificatePem(fixtureText('root.pem')).pem,
        scope: 'ca',
        active: false,
      },
    ]);
  });

  test('skips CAs already stored, by serial and subject', () => {
    const chain = extractAndFilterChain(fixture('bundle.pem'));
    const planned = planMissingCaValues(
      chain,
      [{ serialNumber: INTERMEDIATE_SERIAL, subjectCommonName: 'Test Intermediate CA' }],
      1,
    );
    expect(planned.map((values) => values.subjectCommonName)).toEqual(['Test Root CA']);
  });

  test('deduplicates repeated CAs within one chain', () => {
    const chain = [fixtureText('leaf.pem'), fixtureText('int.pem'), fixtureText('int.pem')];
    expect(planMissingCaValues(chain, [], 1).map((values) => values.subjectCommonName)).toEqual([
      'Test Intermediate CA',
    ]);
  });

  test('a chain without a leaf plans nothing', () => {
    expect(planMissingCaValues([null], [], 1)).toEqual([]);
  });
});

describe('issuer selection', () => {
  const intermediate = parseCertificatePem(fixtureText('int.pem'));
  const leaf = parseCertificatePem(fixtureText('leaf.pem'));
  const candidate = (id: number, dateEnd: Date | null, pem = intermediate.pem) => ({
    id,
    companyId: 1,
    subjectCommonName: 'Test Intermediate CA',
    pemCertificate: pem,
    dateEnd,
  });

  test('selects the verified issuer', () => {
    expect(
      selectIssuerCertificate({ id: 9, companyId: 1, pemCertificate: leaf.pem }, [
        candidate(1, new Date('2027-01-01')),
      ]),
    ).toBe(1);
  });

  test('prefers the furthest expiration among matching issuers', () => {
    expect(
      selectIssuerCertificate({ id: 9, companyId: 1, pemCertificate: leaf.pem }, [
        candidate(1, new Date('2027-01-01')),
        candidate(2, new Date('2032-01-01')),
      ]),
    ).toBe(2);
  });

  test('falls back to the expected subject key identifier', () => {
    // The unrelated certificate cannot have signed the leaf, but the real
    // intermediate is still found by AKI = SKI after the signature check.
    expect(
      selectIssuerCertificate({ id: 9, companyId: 1, pemCertificate: leaf.pem }, [
        candidate(5, new Date('2035-01-01'), fixtureText('unrelated.pem')),
        candidate(1, new Date('2027-01-01')),
      ]),
    ).toBe(1);
  });

  test('never selects a certificate of another company or itself', () => {
    expect(
      selectIssuerCertificate({ id: 1, companyId: 2, pemCertificate: leaf.pem }, [
        candidate(1, new Date('2027-01-01')),
      ]),
    ).toBeNull();
    expect(
      selectIssuerCertificate({ id: 1, companyId: 1, pemCertificate: leaf.pem }, [
        candidate(1, new Date('2027-01-01')),
      ]),
    ).toBeNull();
  });

  test('a certificate without issuer common name has no issuer', () => {
    const selfSigned = parseCertificatePem(fixtureText('root.pem'));
    expect(
      selectIssuerCertificate({ id: 2, companyId: 1, pemCertificate: selfSigned.pem }, [
        candidate(1, new Date('2027-01-01')),
      ]),
    ).toBeNull();
  });
});

describe('certificate chain walk', () => {
  test('follows issuer links from leaf to root', () => {
    const issuers = new Map<number, number | null>([
      [1, 2],
      [2, 3],
      [3, null],
    ]);
    expect(buildCertificateChain(1, issuers)).toEqual([1, 2, 3]);
  });

  test('stops on a cycle', () => {
    const issuers = new Map<number, number | null>([
      [1, 2],
      [2, 1],
    ]);
    expect(buildCertificateChain(1, issuers)).toEqual([1, 2]);
  });

  test('stops when the issuer is unknown', () => {
    expect(buildCertificateChain(1, new Map())).toEqual([1]);
  });
});
