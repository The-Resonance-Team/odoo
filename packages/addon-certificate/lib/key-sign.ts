// Pure ports of certificate.key signing, verification and decryption.
// Source: odoo-old/addons/certificate/models/key.py (pinned 67611077d3ee)
//   STR_TO_HASH      :13-16
//   _sign            :117-145
//   _verify          :147-163
//   _decrypt         :217-247
//   _sign_with_key   :249-299
//   _verify_with_key :301-357

import {
  constants,
  createPrivateKey,
  createPublicKey,
  privateDecrypt,
  sign,
  verify,
} from 'node:crypto';

import { CertificateError } from './errors';
import { getFormattedValue, type Formatting } from './formatting';
import type { KeyReference } from './key-parse';

/** The digest algorithms Odoo supports (key.py:13-16). */
export type HashingAlgorithm = 'sha1' | 'sha256';

const SUPPORTED_HASHES: readonly HashingAlgorithm[] = ['sha1', 'sha256'];

function toBytes(value: string | Uint8Array): Uint8Array {
  return typeof value === 'string' ? new TextEncoder().encode(value) : value;
}

export function assertHashingAlgorithm(
  algorithm: string,
  label: 'hashing' | 'signature',
): asserts algorithm is HashingAlgorithm {
  if (!SUPPORTED_HASHES.includes(algorithm as HashingAlgorithm)) {
    throw new CertificateError(
      `Unsupported ${label} algorithm '${algorithm}'. Currently supported: sha1 and sha256.`,
    );
  }
}

/**
 * _sign_with_key (key.py:249-299): ECDSA, RSA PKCS#1 v1.5 or Ed25519
 * signature of the message with a PEM private key, then formatted.
 *
 * The unsupported-key message interpolates the key type; Odoo interpolates
 * the Python class, the rewrite the Node key type.
 */
export function signWithKey(
  message: string | Uint8Array,
  pemKey: string | Uint8Array,
  pwd?: string | Uint8Array | null,
  hashingAlgorithm = 'sha256',
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  const messageBytes = toBytes(message);
  const pemBytes = toBytes(pemKey);
  const password = pwd ? toBytes(pwd) : undefined;
  assertHashingAlgorithm(hashingAlgorithm, 'hashing');

  let privateKey;
  try {
    privateKey = createPrivateKey({
      key: Buffer.from(pemBytes),
      format: 'pem',
      passphrase: password ? Buffer.from(password) : undefined,
    });
  } catch {
    throw new CertificateError('The private key could not be loaded.');
  }

  let signature: Buffer;
  switch (privateKey.asymmetricKeyType) {
    case 'ec':
      signature = sign(hashingAlgorithm, messageBytes, { key: privateKey, dsaEncoding: 'der' });
      break;
    case 'rsa':
      signature = sign(hashingAlgorithm, messageBytes, privateKey);
      break;
    case 'ed25519':
      signature = sign(null, messageBytes, privateKey);
      break;
    default:
      throw new CertificateError(
        `Unsupported asymmetric cryptography algorithm '${privateKey.asymmetricKeyType}'. Currently supported for signature: ED25519, EC and RSA.`,
      );
  }
  return getFormattedValue(new Uint8Array(signature), formatting);
}

/**
 * _verify_with_key (key.py:301-357): verify a signature with a PEM public
 * key. Ed25519 ignores the signature algorithm, like Odoo.
 *
 * A failed verification is false; a malformed signature that makes the
 * runtime throw is also false (Odoo only catches InvalidSignature).
 */
export function verifyWithKey(
  signedMessage: string | Uint8Array,
  signature: Uint8Array,
  pemKey: string | Uint8Array,
  signatureAlgorithm = 'sha256',
): boolean {
  const messageBytes = toBytes(signedMessage);
  const pemBytes = toBytes(pemKey);

  let publicKey;
  try {
    publicKey = createPublicKey({ key: Buffer.from(pemBytes), format: 'pem' });
  } catch {
    throw new CertificateError('The public key could not be loaded.');
  }

  try {
    switch (publicKey.asymmetricKeyType) {
      case 'ec':
        assertHashingAlgorithm(signatureAlgorithm, 'signature');
        return verify(
          signatureAlgorithm,
          messageBytes,
          { key: publicKey, dsaEncoding: 'der' },
          signature,
        );
      case 'rsa':
        assertHashingAlgorithm(signatureAlgorithm, 'signature');
        return verify(signatureAlgorithm, messageBytes, publicKey, signature);
      case 'ed25519':
        return verify(null, messageBytes, publicKey, signature);
      default:
        throw new CertificateError(
          `Unsupported asymmetric cryptography algorithm '${publicKey.asymmetricKeyType}'. Currently supported for signature: EC and RSA.`,
        );
    }
  } catch (error) {
    if (error instanceof CertificateError) {
      throw error;
    }
    return false;
  }
}

/**
 * _decrypt (key.py:217-247): RSA-OAEP decryption with the reference's PEM
 * private key, loaded without a password like Odoo does, then UTF-8 decoded.
 */
export function decryptWithKey(
  reference: KeyReference,
  message: string | Uint8Array,
  hashingAlgorithm = 'sha256',
): string {
  const messageBytes = toBytes(message);
  if (reference.public) {
    throw new CertificateError('A private key is required to decrypt data.');
  }
  assertHashingAlgorithm(hashingAlgorithm, 'hashing');

  const privateKey = createPrivateKey({ key: reference.pemKey ?? '', format: 'pem' });
  if (privateKey.asymmetricKeyType !== 'rsa') {
    throw new CertificateError(
      `Unsupported asymmetric cryptography algorithm '${privateKey.asymmetricKeyType}'. Currently supported for decryption: RSA.`,
    );
  }
  const decrypted = privateDecrypt(
    {
      key: privateKey,
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: hashingAlgorithm,
    },
    Buffer.from(messageBytes),
  );
  return decrypted.toString('utf8');
}

/** _sign (key.py:117-145): the record-level guards around signWithKey. */
export function signWithKeyReference(
  reference: KeyReference & { readonly name?: string | null },
  message: string | Uint8Array,
  hashingAlgorithm = 'sha256',
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  if (reference.public) {
    throw new CertificateError('Make sure to use a private key to sign documents.');
  }
  if (reference.loadingError) {
    throw new CertificateError(`${reference.name ?? ''} - ${reference.loadingError}`);
  }
  return signWithKey(
    message,
    reference.pemKey ?? '',
    reference.password,
    hashingAlgorithm,
    formatting,
  );
}

/** _verify (key.py:147-163): the record-level guards around verifyWithKey. */
export function verifyWithKeyReference(
  reference: KeyReference & {
    readonly name?: string | null;
    readonly loadingError?: string | null;
  },
  signedMessage: string | Uint8Array,
  signature: Uint8Array,
  hashingAlgorithm = 'sha256',
): boolean {
  if (!reference.public) {
    throw new CertificateError(
      'Make sure to use a public key to verify the signature of documents.',
    );
  }
  if (reference.loadingError) {
    throw new CertificateError(`${reference.name ?? ''} - ${reference.loadingError}`);
  }
  return verifyWithKey(signedMessage, signature, reference.pemKey ?? '', hashingAlgorithm);
}
