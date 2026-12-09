/**
 * Application-layer authenticated encryption for secret columns (ADR 0009).
 *
 * Values are sealed with AES-256-GCM under a 32-byte key from a caller-supplied
 * keyring and stored as `enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>`.
 * The authenticated data binds a value to its column, conventionally
 * `<table>.<column>`, so an envelope copied to another column fails to decrypt.
 *
 * This package never touches the database and never stores keys: configuration
 * supplies the keyring, and callers encrypt before writing and decrypt after
 * reading. Errors carry a `code`, never a key or a value.
 *
 * @example
 * const keyring = createKeyring({ activeKeyId: 'k2', keys: { k1, k2 } });
 * const envelope = encrypt(secret, { aad: 'res_company.gelato_api_key', keyring });
 * const value = decrypt(envelope, { aad: 'res_company.gelato_api_key', keyring });
 */

export { decrypt, encrypt } from './lib/cipher';
export type { DecryptOptions, EncryptOptions } from './lib/cipher';
export { SecretError } from './lib/errors';
export type { SecretErrorCode } from './lib/errors';
export { createKeyring } from './lib/keyring';
export type { Keyring, KeyringInput } from './lib/keyring';
export { redactEnvelope } from './lib/redact';
