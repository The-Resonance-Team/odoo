/**
 * Failure modes of the secret encryption service.
 *
 * `invalid-input` is a caller mistake (a non-string plaintext, an empty AAD),
 * `invalid-keyring` is bad key configuration, `invalid-envelope` is a value
 * without the ADR 0009 shape, `unknown-key` is an envelope naming a key the
 * keyring does not hold, and `decryption-failed` is an authentication failure:
 * wrong key material, wrong AAD, or a modified ciphertext or tag.
 */
export type SecretErrorCode =
  | 'invalid-input'
  | 'invalid-keyring'
  | 'invalid-envelope'
  | 'unknown-key'
  | 'decryption-failed';

/**
 * The only error this package throws. The message is a fixed description: it
 * never contains a key, a plaintext, or an envelope.
 */
export class SecretError extends Error {
  readonly code: SecretErrorCode;

  constructor(code: SecretErrorCode, message: string) {
    super(message);
    this.name = 'SecretError';
    this.code = code;
  }
}
