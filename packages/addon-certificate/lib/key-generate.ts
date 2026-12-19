// Pure ports of certificate.key generation.
// Source: odoo-old/addons/certificate/models/key.py (pinned 67611077d3ee)
//   STR_TO_CURVE            :18-20
//   _generate_ec_private_key :391-418
//   _generate_rsa_private_key:420-454
//   _generate_ed25519_private_key :456-480
//
// Odoo returns a created record; the rewrite returns the values to create
// (the ORM write stays with the caller, docs/diff/certificate.md).

import { generateKeyPairSync, type KeyObject } from 'node:crypto';

import { CertificateError } from './errors';

/** The curves Odoo supports (key.py:18-20): Odoo name to Node/OpenSSL name. */
export const SUPPORTED_CURVES = { SECP256R1: 'prime256v1' } as const;

export type CurveName = keyof typeof SUPPORTED_CURVES;

/** Values of a generated certificate.key record, without the company link. */
export interface GeneratedKey {
  readonly name: string;
  readonly content: string;
  readonly password: string | null;
  readonly public: false;
}

export interface GenerateEcKeyOptions {
  readonly name?: string;
  readonly curve?: string;
  readonly password?: string | null;
}

export interface GenerateRsaKeyOptions {
  readonly name?: string;
  readonly publicExponent?: number;
  readonly keySize?: number;
  readonly password?: string | null;
}

export interface GenerateEd25519KeyOptions {
  readonly name?: string;
  readonly password?: string | null;
}

function exportPrivateKey(privateKey: KeyObject, password?: string | null): string {
  if (password) {
    return privateKey
      .export({ type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: password })
      .toString();
  }
  return privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
}

/**
 * _generate_ec_private_key (key.py:391-418): a P-256 private key in PKCS8
 * PEM, encrypted when a password is given.
 */
export function generateEcPrivateKey(options: GenerateEcKeyOptions = {}): GeneratedKey {
  const { name = 'id_ec', curve = 'SECP256R1', password = null } = options;
  if (!(curve in SUPPORTED_CURVES)) {
    throw new CertificateError(
      `Unsupported curve algorithm '${curve}'. Currently supported: SECP256R1.`,
    );
  }
  const { privateKey } = generateKeyPairSync('ec', {
    namedCurve: SUPPORTED_CURVES[curve as CurveName],
  });
  return { name, content: exportPrivateKey(privateKey, password), password, public: false };
}

/**
 * _generate_rsa_private_key (key.py:420-454): validates the exponent and
 * size, then generates an RSA private key in PKCS8 PEM.
 *
 * The size message says "512 bytes" although the value is bits; the Odoo
 * text is preserved verbatim.
 */
export function generateRsaPrivateKey(options: GenerateRsaKeyOptions = {}): GeneratedKey {
  const { name = 'id_rsa', publicExponent = 65537, keySize = 2048, password = null } = options;
  if (publicExponent !== 65537 && publicExponent !== 3) {
    throw new CertificateError('The public exponent should be 65537 (or 3 for legacy purposes).');
  }
  if (keySize < 512) {
    throw new CertificateError('The key size should be at least 512 bytes.');
  }
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: keySize,
    publicExponent,
  });
  return { name, content: exportPrivateKey(privateKey, password), password, public: false };
}

/**
 * _generate_ed25519_private_key (key.py:456-480): an Ed25519 private key in
 * PKCS8 PEM.
 */
export function generateEd25519PrivateKey(options: GenerateEd25519KeyOptions = {}): GeneratedKey {
  const { name = 'id_ed25519', password = null } = options;
  const { privateKey } = generateKeyPairSync('ed25519');
  return { name, content: exportPrivateKey(privateKey, password), password, public: false };
}
