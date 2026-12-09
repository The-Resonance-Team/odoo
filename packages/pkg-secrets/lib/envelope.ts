import { SecretError } from './errors';

/** The only supported envelope version (ADR 0009). */
export const ENVELOPE_VERSION = 'enc:v1';
/** AES-GCM nonce length in bytes. */
export const NONCE_BYTES = 12;
/** AES-GCM authentication tag length in bytes. */
export const TAG_BYTES = 16;
/** Smallest body: a nonce and a tag, with no ciphertext (empty plaintext). */
export const MIN_BODY_BYTES = NONCE_BYTES + TAG_BYTES;

const KEY_ID = /^[A-Za-z0-9_-]{1,32}$/;
// The same shape the database CHECK enforces: version, key id, unpadded body.
const ENVELOPE = /^enc:v1:([A-Za-z0-9_-]{1,32}):([A-Za-z0-9_-]{38,})$/;

/** True when `value` can be a key id: 1-32 URL-safe characters. */
export function isKeyId(value: unknown): value is string {
  return typeof value === 'string' && KEY_ID.test(value);
}

/** Envelope parts, already checked for shape and minimum length. */
export interface ParsedEnvelope {
  readonly keyId: string;
  readonly nonce: Buffer;
  readonly ciphertext: Buffer;
  readonly tag: Buffer;
}

/** Parse an ADR 0009 envelope, rejecting anything the database CHECK rejects. */
export function parseEnvelope(value: unknown): ParsedEnvelope {
  const match = typeof value === 'string' ? ENVELOPE.exec(value) : null;
  if (match === null) {
    throw new SecretError('invalid-envelope', 'The value is not an enc:v1 secret envelope.');
  }
  const [, keyId, encoded] = match;
  const body = Buffer.from(encoded, 'base64url');
  // Base64url decoding is lenient; require canonical spelling so two strings
  // never decode to the same sealed bytes.
  if (body.toString('base64url') !== encoded || body.length < MIN_BODY_BYTES) {
    throw new SecretError(
      'invalid-envelope',
      'The envelope body is not canonical base64url of a nonce, ciphertext and tag.',
    );
  }
  const tagStart = body.length - TAG_BYTES;
  return {
    keyId,
    nonce: body.subarray(0, NONCE_BYTES),
    ciphertext: body.subarray(NONCE_BYTES, tagStart),
    tag: body.subarray(tagStart),
  };
}

/** Format `nonce || ciphertext || tag` as an ADR 0009 envelope. */
export function formatEnvelope(keyId: string, sealed: Uint8Array): string {
  return `${ENVELOPE_VERSION}:${keyId}:${Buffer.from(sealed).toString('base64url')}`;
}
