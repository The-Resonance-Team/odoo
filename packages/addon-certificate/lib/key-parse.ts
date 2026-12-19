// Pure ports of certificate.key parsing and public-key extraction.
// Source: odoo-old/addons/certificate/models/key.py (pinned 67611077d3ee)
//   _compute_pem_key                :68-115
//   _get_public_key_numbers_bytes  :165-180
//   _get_public_key_bytes          :182-215
//   _numbers_public_key_bytes_with_key :359-389
//   _check_key_loading_error       :482-486

import { createPrivateKey, createPublicKey, type KeyObject } from 'node:crypto';

import { CertificateError } from './errors';
import { getFormattedValue, intToBytes, toByteArray, type Formatting } from './formatting';

/** Message of the loading_error field (key.py:100). */
export const KEY_LOADING_ERROR =
  'This key could not be loaded. Either its content or its password is erroneous.';

/** Default name of a new key (key.py:41). */
export const DEFAULT_KEY_NAME = 'New key';

/** The stored key fields computed from the uploaded content. */
export interface KeyFields {
  readonly pemKey: string | null;
  readonly public: boolean | null;
  /** Empty string when the key loaded, like the Odoo field. */
  readonly loadingError: string;
}

/** A certificate.key record, reduced to the fields the pure helpers read. */
export interface KeyReference {
  readonly pemKey: string | null;
  readonly public: boolean | null;
  readonly password?: string | null;
  /** The stored loading error, when the key record has one. */
  readonly loadingError?: string | null;
}

type Handler = (content: Uint8Array, password?: string) => { key: KeyObject; public: boolean };

// _compute_pem_key handlers, in Odoo order (key.py:71-76).
const HANDLERS: readonly Handler[] = [
  (content, password) => ({
    key: createPrivateKey({ key: content, format: 'der', passphrase: password }),
    public: false,
  }),
  (content, password) => ({
    key: createPrivateKey({ key: content, format: 'pem', passphrase: password }),
    public: false,
  }),
  (content) => ({ key: createPublicKey({ key: content, format: 'der' }), public: true }),
  (content) => ({ key: createPublicKey({ key: content, format: 'pem' }), public: true }),
];

/**
 * _compute_pem_key (key.py:68-115): try DER private, PEM private, DER public
 * and PEM public in that order. A loaded key is re-serialized to SPKI PEM
 * (public) or PKCS8 PEM (private, encrypted with the password when given).
 */
export function computeKeyFields(
  content: Uint8Array | null | undefined,
  password?: string,
): KeyFields {
  if (!content || content.length === 0) {
    return { pemKey: null, public: null, loadingError: '' };
  }
  const pwd = password ? password : undefined;
  for (const handler of HANDLERS) {
    try {
      const { key, public: isPublic } = handler(content, pwd);
      if (isPublic) {
        return {
          pemKey: key.export({ type: 'spki', format: 'pem' }).toString(),
          public: true,
          loadingError: '',
        };
      }
      const pemKey = pwd
        ? key
            .export({ type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: pwd })
            .toString()
        : key.export({ type: 'pkcs8', format: 'pem' }).toString();
      return { pemKey, public: false, loadingError: '' };
    } catch {
      // Try the next handler.
    }
  }
  return { pemKey: null, public: null, loadingError: KEY_LOADING_ERROR };
}

/** _check_key_loading_error (key.py:482-486): raise the stored loading error. */
export function checkKeyLoadingError(fields: Pick<KeyFields, 'loadingError'>): void {
  if (fields.loadingError) {
    throw new CertificateError(fields.loadingError, 'validation');
  }
}

function loadPublicKey(reference: KeyReference): KeyObject {
  if (reference.public) {
    return createPublicKey({ key: reference.pemKey ?? '', format: 'pem' });
  }
  const privateKey = createPrivateKey({
    key: reference.pemKey ?? '',
    format: 'pem',
    passphrase: reference.password ?? undefined,
  });
  return createPublicKey(privateKey);
}

/**
 * _get_public_key_bytes (key.py:182-215): the reference's public key as SPKI
 * DER (encoding 'der') or PEM (any other encoding), then formatted.
 */
export function getKeyPublicKeyBytes(
  reference: KeyReference,
  encoding = 'der',
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  const publicKey = loadPublicKey(reference);
  const exported = publicKey.export({
    type: 'spki',
    format: encoding === 'der' ? 'der' : 'pem',
  });
  return getFormattedValue(toByteArray(exported), formatting);
}

function base64UrlToBigInt(value: string | undefined): bigint {
  if (!value) {
    return 0n;
  }
  const bytes = Buffer.from(value, 'base64url');
  return bytes.length === 0 ? 0n : BigInt(`0x${bytes.toString('hex')}`);
}

/**
 * _numbers_public_key_bytes_with_key (key.py:359-389): for an EC key the
 * (x, y) numbers, for an RSA key the (e, n) numbers, each as minimal
 * big-endian bytes and then formatted. Other key types are a UserError.
 */
export function numbersPublicKeyBytesWithKey(
  pemKey: string | Uint8Array,
  formatting: Formatting = 'encodebytes',
): [Uint8Array, Uint8Array] {
  let publicKey: KeyObject;
  try {
    publicKey = createPublicKey({
      key: typeof pemKey === 'string' ? pemKey : Buffer.from(pemKey),
      format: 'pem',
    });
  } catch {
    throw new CertificateError('The public key could not be loaded.');
  }

  const jwk = publicKey.export({ format: 'jwk' }) as Record<string, string>;
  let first: bigint;
  let second: bigint;
  if (publicKey.asymmetricKeyType === 'ec') {
    first = base64UrlToBigInt(jwk.x);
    second = base64UrlToBigInt(jwk.y);
  } else if (publicKey.asymmetricKeyType === 'rsa') {
    first = base64UrlToBigInt(jwk.e);
    second = base64UrlToBigInt(jwk.n);
  } else {
    throw new CertificateError(
      `Unsupported asymmetric cryptography algorithm '${publicKey.asymmetricKeyType}'. Currently supported: EC, RSA.`,
    );
  }
  return [
    getFormattedValue(intToBytes(first), formatting),
    getFormattedValue(intToBytes(second), formatting),
  ];
}

/**
 * _get_public_key_numbers_bytes (key.py:165-180): the public key numbers of
 * the reference, read from its PEM public key.
 */
export function getKeyPublicKeyNumbersBytes(
  reference: KeyReference,
  formatting: Formatting = 'encodebytes',
): [Uint8Array, Uint8Array] {
  return numbersPublicKeyBytesWithKey(getKeyPublicKeyBytes(reference, 'pem', ''), formatting);
}
