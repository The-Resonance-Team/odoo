import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { formatEnvelope, isKeyId, NONCE_BYTES, parseEnvelope, TAG_BYTES } from './envelope';
import { KEY_BYTES } from './keyring';
import { SecretError } from './errors';

import type { Keyring } from './keyring';

const ALGORITHM = 'aes-256-gcm';

/** Options for {@link encrypt}. */
export interface EncryptOptions {
  /** Authenticated data binding the value to its column: `<table>.<column>`. */
  aad: string;
  keyring: Keyring;
  /** Key id to encrypt with. Defaults to `keyring.activeKeyId`. */
  keyId?: string;
}

/** Options for {@link decrypt}. */
export interface DecryptOptions {
  /** The same authenticated data that was used when the value was encrypted. */
  aad: string;
  keyring: Keyring;
}

function aadBytes(aad: unknown): Buffer {
  if (typeof aad !== 'string' || aad.length === 0) {
    throw new SecretError('invalid-input', 'Authenticated data must be a non-empty string.');
  }
  return Buffer.from(aad, 'utf8');
}

function keyFor(keyring: Keyring, keyId: string): Uint8Array {
  const key = keyring.keys.get(keyId);
  if (key === undefined) {
    throw new SecretError(
      'unknown-key',
      'The envelope names a key that the keyring does not hold.',
    );
  }
  if (key.byteLength !== KEY_BYTES) {
    throw new SecretError('invalid-keyring', 'The key must be 32 bytes.');
  }
  return key;
}

/**
 * Encrypt a UTF-8 plaintext into an `enc:v1` envelope. A fresh random 96-bit
 * nonce is used on every call, so equal plaintexts produce different values.
 */
export function encrypt(plaintext: string, options: EncryptOptions): string {
  if (typeof plaintext !== 'string') {
    throw new SecretError('invalid-input', 'The plaintext must be a string.');
  }
  const aad = aadBytes(options.aad);
  const keyId = options.keyId ?? options.keyring.activeKeyId;
  if (!isKeyId(keyId)) {
    throw new SecretError('invalid-input', 'The key id must be 1-32 URL-safe characters.');
  }
  const key = keyFor(options.keyring, keyId);
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return formatEnvelope(keyId, Buffer.concat([nonce, ciphertext, cipher.getAuthTag()]));
}

/**
 * Decrypt an `enc:v1` envelope. Fails closed: a malformed envelope, a key id
 * missing from the keyring, a wrong key, a wrong AAD, or modified ciphertext
 * or tag all throw a {@link SecretError}.
 */
export function decrypt(envelope: string, options: DecryptOptions): string {
  const aad = aadBytes(options.aad);
  const parsed = parseEnvelope(envelope);
  const key = keyFor(options.keyring, parsed.keyId);
  try {
    const decipher = createDecipheriv(ALGORITHM, key, parsed.nonce, { authTagLength: TAG_BYTES });
    decipher.setAAD(aad);
    decipher.setAuthTag(parsed.tag);
    return Buffer.concat([decipher.update(parsed.ciphertext), decipher.final()]).toString('utf8');
  } catch {
    throw new SecretError(
      'decryption-failed',
      'The value could not be authenticated with this key and authenticated data.',
    );
  }
}
