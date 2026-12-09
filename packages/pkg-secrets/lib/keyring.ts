import { isKeyId } from './envelope';
import { SecretError } from './errors';

/** AES-256 key length in bytes. */
export const KEY_BYTES = 32;

/**
 * Key id -> 32-byte key, plus the key id new values are encrypted with. Old
 * keys stay in the map so existing envelopes still decrypt after rotation.
 */
export interface Keyring {
  readonly activeKeyId: string;
  readonly keys: ReadonlyMap<string, Uint8Array>;
}

/** Configuration accepted by {@link createKeyring}. */
export interface KeyringInput {
  activeKeyId: string;
  keys: Readonly<Record<string, Uint8Array>> | ReadonlyMap<string, Uint8Array>;
}

function entriesOf(keys: KeyringInput['keys']): [string, Uint8Array][] {
  return keys instanceof Map ? [...keys] : Object.entries(keys);
}

/**
 * Validate configuration into a keyring. Keys are copied, so later mutation
 * of the caller's buffers cannot change what the ring holds.
 */
export function createKeyring(input: KeyringInput): Keyring {
  const entries = entriesOf(input.keys);
  if (entries.length === 0) {
    throw new SecretError('invalid-keyring', 'The keyring must hold at least one key.');
  }
  const keys = new Map<string, Uint8Array>();
  for (const [keyId, key] of entries) {
    if (!isKeyId(keyId)) {
      throw new SecretError('invalid-keyring', 'Every key id must be 1-32 URL-safe characters.');
    }
    if (!(key instanceof Uint8Array) || key.byteLength !== KEY_BYTES) {
      throw new SecretError('invalid-keyring', 'Every key must be 32 bytes.');
    }
    keys.set(keyId, new Uint8Array(key));
  }
  if (!isKeyId(input.activeKeyId) || !keys.has(input.activeKeyId)) {
    throw new SecretError('invalid-keyring', 'The active key id must name a key in the keyring.');
  }
  return { activeKeyId: input.activeKeyId, keys };
}
