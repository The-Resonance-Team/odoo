import { describe, expect, test } from 'bun:test';
import { constants, publicEncrypt } from 'node:crypto';

import {
  checkKeyLoadingError,
  computeKeyFields,
  decryptWithKey,
  generateEcPrivateKey,
  generateEd25519PrivateKey,
  generateRsaPrivateKey,
  getKeyPublicKeyBytes,
  getKeyPublicKeyNumbersBytes,
  intToBytes,
  KEY_LOADING_ERROR,
  numbersPublicKeyBytesWithKey,
  signWithKey,
  verifyWithKey,
} from '../index';
import { fixture, text } from './fixtures';

const ENCRYPTED_KEY_PASSWORD = 'foobar';

function publicPemOf(content: string): string {
  return text(getKeyPublicKeyBytes({ pemKey: content, public: false }, 'pem', ''));
}

describe('key parsing', () => {
  test('loads a private key and normalizes it to PKCS8 PEM', () => {
    const fields = computeKeyFields(fixture('leaf.key'));
    expect(fields.public).toBe(false);
    expect(fields.loadingError).toBe('');
    expect(fields.pemKey?.startsWith('-----BEGIN PRIVATE KEY-----')).toBe(true);
  });

  test('loads a public key and normalizes it to SPKI PEM', () => {
    const privateFields = computeKeyFields(fixture('leaf.key'));
    const publicPem = publicPemOf(privateFields.pemKey ?? '');
    const fields = computeKeyFields(new TextEncoder().encode(publicPem));
    expect(fields.public).toBe(true);
    expect(fields.loadingError).toBe('');
    expect(fields.pemKey).toBe(publicPem);
  });

  test('a password-protected key needs the right password', () => {
    const encrypted = fixture('encrypted_private.key');
    expect(computeKeyFields(encrypted, ENCRYPTED_KEY_PASSWORD).loadingError).toBe('');

    const noPassword = computeKeyFields(encrypted);
    expect(noPassword.pemKey).toBeNull();
    expect(noPassword.loadingError).toBe(KEY_LOADING_ERROR);

    const wrongPassword = computeKeyFields(encrypted, 'barfoo');
    expect(wrongPassword.loadingError).toBe(KEY_LOADING_ERROR);
  });

  test('unreadable content is a loading error', () => {
    expect(computeKeyFields(new TextEncoder().encode('garbage')).loadingError).toBe(
      KEY_LOADING_ERROR,
    );
  });

  test('empty content resets every field', () => {
    expect(computeKeyFields(new Uint8Array())).toEqual({
      pemKey: null,
      public: null,
      loadingError: '',
    });
  });

  test('the loading error constraint raises the stored message', () => {
    expect(() => checkKeyLoadingError({ loadingError: KEY_LOADING_ERROR })).toThrow(
      KEY_LOADING_ERROR,
    );
    expect(() => checkKeyLoadingError({ loadingError: '' })).not.toThrow();
  });
});

describe('signing and verification', () => {
  test('RSA round-trips', () => {
    const key = generateRsaPrivateKey();
    const signature = signWithKey('hello', key.content, null, 'sha256', 'raw');
    expect(verifyWithKey('hello', signature, publicPemOf(key.content))).toBe(true);
    expect(verifyWithKey('tampered', signature, publicPemOf(key.content))).toBe(false);
  });

  test('EC round-trips', () => {
    const key = generateEcPrivateKey();
    const signature = signWithKey('hello', key.content, null, 'sha256', 'raw');
    expect(verifyWithKey('hello', signature, publicPemOf(key.content))).toBe(true);
    expect(verifyWithKey('other', signature, publicPemOf(key.content))).toBe(false);
  });

  test('Ed25519 round-trips and ignores the algorithm', () => {
    const key = generateEd25519PrivateKey();
    const signature = signWithKey('hello', key.content, null, 'sha256', 'raw');
    expect(verifyWithKey('hello', signature, publicPemOf(key.content), 'sha1')).toBe(true);
    expect(verifyWithKey('other', signature, publicPemOf(key.content))).toBe(false);
  });

  test('an unsupported hashing algorithm is a UserError', () => {
    const key = generateRsaPrivateKey();
    expect(() => signWithKey('hello', key.content, null, 'md5')).toThrow(
      "Unsupported hashing algorithm 'md5'. Currently supported: sha1 and sha256.",
    );
    expect(() => verifyWithKey('hello', new Uint8Array(), publicPemOf(key.content), 'md5')).toThrow(
      "Unsupported signature algorithm 'md5'. Currently supported: sha1 and sha256.",
    );
  });

  test('a signature from another key does not verify', () => {
    const first = generateRsaPrivateKey();
    const second = generateRsaPrivateKey();
    const signature = signWithKey('hello', first.content, null, 'sha256', 'raw');
    expect(verifyWithKey('hello', signature, publicPemOf(second.content))).toBe(false);
  });

  test('an invalid public key is a UserError', () => {
    expect(() => verifyWithKey('hello', new Uint8Array(), 'not a key')).toThrow(
      'The public key could not be loaded.',
    );
  });
});

describe('decryption', () => {
  test('RSA OAEP decrypts a message encrypted with the public key', () => {
    const key = generateRsaPrivateKey();
    const publicPem = publicPemOf(key.content);
    const encrypted = publicEncrypt(
      { key: publicPem, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
      Buffer.from('secret'),
    );
    expect(decryptWithKey({ pemKey: key.content, public: false }, new Uint8Array(encrypted))).toBe(
      'secret',
    );
  });

  test('a public key cannot decrypt', () => {
    const key = generateRsaPrivateKey();
    expect(() =>
      decryptWithKey({ pemKey: publicPemOf(key.content), public: true }, new Uint8Array()),
    ).toThrow('A private key is required to decrypt data.');
  });

  test('a non-RSA key cannot decrypt', () => {
    const key = generateEcPrivateKey();
    expect(() => decryptWithKey({ pemKey: key.content, public: false }, new Uint8Array())).toThrow(
      "Unsupported asymmetric cryptography algorithm 'ec'. Currently supported for decryption: RSA.",
    );
  });
});

describe('public key numbers', () => {
  test('RSA numbers are the exponent then the modulus', () => {
    const key = generateRsaPrivateKey();
    const [exponent, modulus] = getKeyPublicKeyNumbersBytes(
      { pemKey: key.content, public: false },
      'raw',
    );
    expect(exponent).toEqual(intToBytes(65537n));
    expect(modulus.length).toBe(256);
  });

  test('EC numbers are x then y', () => {
    const key = generateEcPrivateKey();
    const [x, y] = getKeyPublicKeyNumbersBytes({ pemKey: key.content, public: false }, 'raw');
    expect(x.length).toBe(32);
    expect(y.length).toBe(32);
  });

  test('the helper works from a PEM public key', () => {
    const key = generateRsaPrivateKey();
    const publicPem = publicPemOf(key.content);
    expect(numbersPublicKeyBytesWithKey(publicPem, 'raw')).toEqual(
      getKeyPublicKeyNumbersBytes({ pemKey: key.content, public: false }, 'raw'),
    );
  });

  test('an unreadable PEM key is a UserError', () => {
    expect(() => numbersPublicKeyBytesWithKey('not a key')).toThrow(
      'The public key could not be loaded.',
    );
  });
});

describe('key generation', () => {
  test('generates the three supported key types', () => {
    for (const generated of [
      generateEcPrivateKey(),
      generateRsaPrivateKey({ keySize: 512 }),
      generateEd25519PrivateKey(),
    ]) {
      const fields = computeKeyFields(new TextEncoder().encode(generated.content));
      expect(fields.public).toBe(false);
      expect(fields.loadingError).toBe('');
      expect(generated.public).toBe(false);
    }
  });

  test('encrypts a generated key when a password is given', () => {
    const generated = generateEcPrivateKey({ password: 'secret' });
    expect(generated.password).toBe('secret');
    expect(
      computeKeyFields(new TextEncoder().encode(generated.content), 'secret').loadingError,
    ).toBe('');
    expect(computeKeyFields(new TextEncoder().encode(generated.content)).loadingError).toBe(
      KEY_LOADING_ERROR,
    );
  });

  test('validates the curve, exponent and key size', () => {
    expect(() => generateEcPrivateKey({ curve: 'P-256' })).toThrow(
      "Unsupported curve algorithm 'P-256'. Currently supported: SECP256R1.",
    );
    expect(() => generateRsaPrivateKey({ publicExponent: 17 })).toThrow(
      'The public exponent should be 65537 (or 3 for legacy purposes).',
    );
    expect(() => generateRsaPrivateKey({ keySize: 256 })).toThrow(
      'The key size should be at least 512 bytes.',
    );
  });
});
