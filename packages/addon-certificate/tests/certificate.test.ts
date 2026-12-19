import { describe, expect, test } from 'bun:test';

import {
  CERTIFICATE_LOADING_ERROR,
  CERTIFICATE_PASSWORD_REQUIRED_ERROR,
  certificatePrivateKeyName,
  certificateSigningError,
  checkCertificateKeyCompatibility,
  checkCertificateLoaded,
  computeCertificateFields,
  computeKeyFields,
  computeIsValid,
  extractPrivateKeyPem,
  getCertificatePublicKeyBytes,
  getCertificatePublicKeyNumbersBytes,
  getDerCertificateBytes,
  getFingerprintBytes,
  getKeyPublicKeyBytes,
  getSignatureBytes,
  intToBytes,
  parseCertificatePem,
  searchIsValidDomain,
  type Pkcs12Decoder,
} from '../index';
import { fixture, fixtureText, hex, text } from './fixtures';

const LEAF_SERIAL = '680406544947225489441782774258945130027651403147';
const LEAF_SHA256 = '367e43a77b07cab1a41a8146591398cf8a5c61a29829d5dce255372ca230be84';

const decodePkcs12: Pkcs12Decoder = () => ({
  leafPem: fixtureText('leaf.pem'),
  additionalPems: [],
  keyPem: fixtureText('leaf.key'),
});

function keyReference(name: string) {
  const fields = computeKeyFields(fixture(name));
  return { pemKey: fields.pemKey, public: fields.public, loadingError: fields.loadingError };
}

describe('certificate fields', () => {
  test('fills every field from a PEM certificate', () => {
    const fields = computeCertificateFields(fixture('leaf.pem'));
    expect(fields.subjectCommonName).toBe('Test Leaf');
    expect(fields.contentFormat).toBe('pem');
    expect(fields.serialNumber).toBe(LEAF_SERIAL);
    expect(fields.dateStart?.toISOString()).toBe('2026-12-19T16:33:47.000Z');
    expect(fields.dateEnd?.toISOString()).toBe('2027-12-19T16:33:47.000Z');
    expect(fields.loadingError).toBe('');
    expect(fields.pemCertificate?.startsWith('-----BEGIN CERTIFICATE-----')).toBe(true);
  });

  test('detects DER content', () => {
    expect(computeCertificateFields(fixture('leaf.der')).contentFormat).toBe('der');
  });

  test('keeps the leaf of a bundle', () => {
    const fields = computeCertificateFields(fixture('bundle.pem'));
    expect(fields.subjectCommonName).toBe('Test Leaf');
  });

  test('empty content resets every field', () => {
    expect(computeCertificateFields(new Uint8Array())).toEqual({
      pemCertificate: null,
      subjectCommonName: null,
      contentFormat: null,
      dateStart: null,
      dateEnd: null,
      serialNumber: null,
      loadingError: null,
    });
  });

  test('unreadable content resets and reports a password error only with a password', () => {
    const garbage = new TextEncoder().encode('garbage');
    expect(computeCertificateFields(garbage).loadingError).toBeNull();
    expect(computeCertificateFields(garbage, 'secret').loadingError).toBe(
      CERTIFICATE_LOADING_ERROR,
    );
  });
});

describe('validity', () => {
  const fields = computeCertificateFields(fixture('leaf.pem'));

  test('is valid between the bounds, inclusive', () => {
    expect(computeIsValid(fields, fields.dateStart ?? new Date())).toBe(true);
    expect(computeIsValid(fields, fields.dateEnd ?? new Date())).toBe(true);
    expect(computeIsValid(fields, new Date('2027-06-01T00:00:00Z'))).toBe(true);
  });

  test('is invalid before, after or without dates', () => {
    expect(computeIsValid(fields, new Date('2026-01-01T00:00:00Z'))).toBe(false);
    expect(computeIsValid(fields, new Date('2028-01-01T00:00:00Z'))).toBe(false);
    expect(computeIsValid({ dateStart: null, dateEnd: new Date(), loadingError: null })).toBe(
      false,
    );
    expect(computeIsValid({ ...fields, loadingError: 'error' })).toBe(false);
  });

  test('the search domain matches Odoo and only supports in', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    expect(searchIsValidDomain('in', now)).toEqual([
      ['pem_certificate', '!=', false],
      ['date_start', '<=', now],
      ['date_end', '>=', now],
      ['loading_error', '=', ''],
    ]);
    expect(searchIsValidDomain('=', now)).toBeNull();
    expect(searchIsValidDomain('not in', now)).toBeNull();
  });
});

describe('constraints', () => {
  test('content without a PEM must report an error', () => {
    expect(
      checkCertificateLoaded({
        content: new Uint8Array([1]),
        pemCertificate: null,
        loadingError: null,
      }),
    ).toBe(CERTIFICATE_PASSWORD_REQUIRED_ERROR);
    expect(
      checkCertificateLoaded({
        content: new Uint8Array([1]),
        pemCertificate: null,
        loadingError: CERTIFICATE_LOADING_ERROR,
      }),
    ).toBe(CERTIFICATE_LOADING_ERROR);
    expect(
      checkCertificateLoaded({ content: null, pemCertificate: null, loadingError: null }),
    ).toBeNull();
    expect(
      checkCertificateLoaded({
        content: new Uint8Array([1]),
        pemCertificate: 'pem',
        loadingError: null,
      }),
    ).toBeNull();
  });

  test('the certificate key must match the linked keys', () => {
    const certificatePem = fixtureText('leaf.pem');
    const leafKey = keyReference('leaf.key');
    expect(checkCertificateKeyCompatibility({ certificatePem, privateKey: leafKey })).toBeNull();

    expect(
      checkCertificateKeyCompatibility({
        certificatePem,
        privateKey: keyReference('leaf2.key'),
      }),
    ).toBe('The certificate and private key are not compatible.');

    const publicPem = text(getKeyPublicKeyBytes(keyReference('leaf.key'), 'pem', ''));
    const publicKey = computeKeyFields(new TextEncoder().encode(publicPem));
    expect(
      checkCertificateKeyCompatibility({
        certificatePem,
        publicKey: { pemKey: publicKey.pemKey, public: publicKey.public },
      }),
    ).toBeNull();

    expect(
      checkCertificateKeyCompatibility({
        certificatePem,
        publicKey: { pemKey: null, public: true, loadingError: 'broken key' },
      }),
    ).toBe('broken key');
  });
});

describe('certificate bytes', () => {
  const certificatePem = fixtureText('leaf.pem');

  test('DER bytes equal the DER fixture', () => {
    expect(getDerCertificateBytes(certificatePem, 'raw')).toEqual(
      new Uint8Array(fixture('leaf.der')),
    );
  });

  test('fingerprints are raw digests for the supported algorithms', () => {
    expect(hex(getFingerprintBytes(certificatePem, 'sha256', 'raw'))).toBe(LEAF_SHA256);
    expect(getFingerprintBytes(certificatePem, 'sha1', 'raw')).toHaveLength(20);
    expect(() => getFingerprintBytes(certificatePem, 'md5', 'raw')).toThrow(
      "Unsupported hashing algorithm 'md5'. Currently supported: sha1 and sha256.",
    );
  });

  test('the signature is non-empty', () => {
    expect(getSignatureBytes(certificatePem, 'raw').length).toBeGreaterThan(0);
  });

  test('the certificate public key matches its parsed SPKI', () => {
    const certificate = parseCertificatePem(certificatePem);
    expect(getCertificatePublicKeyBytes(certificatePem, null, 'der', 'raw')).toEqual(
      certificate.publicKeyDer,
    );
    expect(text(getCertificatePublicKeyBytes(certificatePem, null, 'pem', 'raw'))).toContain(
      '-----BEGIN PUBLIC KEY-----',
    );
    const [exponent] = getCertificatePublicKeyNumbersBytes(certificatePem, null, 'raw');
    expect(exponent).toEqual(intToBytes(65537n));
  });
});

describe('private key extraction', () => {
  test('extracts and normalizes the key of a PEM bundle', () => {
    const keyPem = extractPrivateKeyPem(fixture('bundle.pem'), 'pem');
    expect(keyPem?.startsWith('-----BEGIN PRIVATE KEY-----')).toBe(true);
    const certificatePublic = parseCertificatePem(fixtureText('leaf.pem')).publicKeyPem;
    expect(text(getKeyPublicKeyBytes({ pemKey: keyPem, public: false }, 'pem', ''))).toBe(
      certificatePublic,
    );
  });

  test('no key for DER content or a missing key block', () => {
    expect(extractPrivateKeyPem(fixture('leaf.der'), 'der')).toBeNull();
    expect(extractPrivateKeyPem(fixture('chain-only.pem'), 'pem')).toBeNull();
  });

  test('PKCS12 key extraction uses the caller decoder, otherwise is a gap', () => {
    expect(extractPrivateKeyPem(fixture('cert.pfx'), 'pkcs12', 'example', decodePkcs12)).toBe(
      fixtureText('leaf.key'),
    );
    expect(extractPrivateKeyPem(fixture('cert.pfx'), 'pkcs12', 'example')).toBeNull();
  });

  test('the default key name prefers the subject, then the record name', () => {
    expect(certificatePrivateKeyName('Test Leaf', 'My certificate')).toBe('Test Leaf.key');
    expect(certificatePrivateKeyName(null, 'My certificate')).toBe('My certificate.key');
    expect(certificatePrivateKeyName(null, null)).toBe('.key');
  });
});

describe('signing guards', () => {
  test('reports the Odoo UserError before signing', () => {
    expect(
      certificateSigningError({ isValid: true, loadingError: '', hasPrivateKey: true }),
    ).toBeNull();
    expect(
      certificateSigningError({ isValid: false, loadingError: 'bad cert', hasPrivateKey: true }),
    ).toBe('bad cert');
    expect(certificateSigningError({ isValid: false, loadingError: '', hasPrivateKey: true })).toBe(
      'This certificate is not valid, its validity has expired.',
    );
    expect(certificateSigningError({ isValid: true, loadingError: '', hasPrivateKey: false })).toBe(
      'No private key linked to the certificate, it is required to sign documents.',
    );
  });
});
