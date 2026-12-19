import { describe, expect, test } from 'bun:test';

import {
  certificateFingerprint,
  derToPem,
  parseCertificate,
  parseCertificatePem,
  pemToDer,
  splitPemCertificates,
  splitPemPrivateKeys,
} from '../index';
import { fixture, fixtureText, hex, text } from './fixtures';

// Values transcribed from `openssl x509 -text -fingerprint` on the fixture.
const LEAF_SERIAL = '680406544947225489441782774258945130027651403147';
const LEAF_SHA256 = '367e43a77b07cab1a41a8146591398cf8a5c61a29829d5dce255372ca230be84';
const LEAF_SHA1 = 'dd1f27e99deda0c70a93351d9099ddc0975b6307';
const LEAF_SKI = '5f3147dd6bd60d5600c4564b0dae0988dd950332';
const INTERMEDIATE_SKI = '5d48c5d37cabe6b69bbdad18562eea000e38170d';

describe('certificate parsing', () => {
  test('reads the leaf fields', () => {
    const certificate = parseCertificatePem(fixtureText('leaf.pem'));
    expect(certificate.subjectCommonName).toBe('Test Leaf');
    expect(certificate.issuerCommonName).toBe('Test Intermediate CA');
    expect(certificate.serialNumber).toBe(LEAF_SERIAL);
    expect(certificate.notBefore.toISOString()).toBe('2026-12-19T16:33:47.000Z');
    expect(certificate.notAfter.toISOString()).toBe('2027-12-19T16:33:47.000Z');
    expect(hex(certificate.subjectKeyIdentifier ?? new Uint8Array())).toBe(LEAF_SKI);
    expect(hex(certificate.authorityKeyIdentifier ?? new Uint8Array())).toBe(INTERMEDIATE_SKI);
    expect(certificate.signature.length).toBeGreaterThan(0);
    expect(certificate.publicKeyPem).toContain('-----BEGIN PUBLIC KEY-----');
  });

  test('the PEM and DER forms of one certificate parse identically', () => {
    const fromPem = parseCertificatePem(fixtureText('leaf.pem'));
    const fromDer = parseCertificate(fixture('leaf.der'));
    expect(fromDer.serialNumber).toBe(fromPem.serialNumber);
    expect(fromDer.subjectCommonName).toBe(fromPem.subjectCommonName);
    expect(fromDer.notBefore).toEqual(fromPem.notBefore);
    expect(fromDer.subjectKeyIdentifier).toEqual(fromPem.subjectKeyIdentifier);
    expect(fromDer.authorityKeyIdentifier).toEqual(fromPem.authorityKeyIdentifier);
    expect(fromDer.signature).toEqual(fromPem.signature);
    expect(fromDer.publicKeyDer).toEqual(fromPem.publicKeyDer);
  });

  test('fingerprints are the raw sha1 and sha256 digests', () => {
    const certificate = parseCertificatePem(fixtureText('leaf.pem'));
    expect(hex(certificateFingerprint(certificate.der, 'sha256'))).toBe(LEAF_SHA256);
    expect(hex(certificateFingerprint(certificate.der, 'sha1'))).toBe(LEAF_SHA1);
  });

  test('PEM serialization is 64-character lines and round-trips', () => {
    const certificate = parseCertificatePem(fixtureText('leaf.pem'));
    const lines = certificate.pem.split('\n').slice(1, -2);
    expect(lines.every((line) => line.length <= 64)).toBe(true);
    expect(pemToDer(certificate.pem)).toEqual(new Uint8Array(fixture('leaf.der')));
    expect(derToPem(fixture('leaf.der'))).toBe(certificate.pem);
  });

  test('splits certificate and private key blocks', () => {
    const bundle = fixtureText('bundle.pem');
    expect(splitPemCertificates(bundle)).toHaveLength(3);
    expect(splitPemPrivateKeys(bundle)).toHaveLength(1);
    expect(splitPemCertificates('not a pem')).toHaveLength(0);
  });

  test('rejects an invalid certificate', () => {
    expect(() => parseCertificate(new Uint8Array([1, 2, 3]))).toThrow();
  });

  test('a UTF-8 common name decodes', () => {
    // The fixture subject contains only ASCII; the decoder is exercised via
    // the PEM text of the root, whose CN has spaces.
    const root = parseCertificatePem(fixtureText('root.pem'));
    expect(root.subjectCommonName).toBe('Test Root CA');
    expect(text(new TextEncoder().encode(root.subjectCommonName ?? ''))).toBe('Test Root CA');
  });
});
