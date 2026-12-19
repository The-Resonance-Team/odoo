// Pure ports of certificate.certificate computes and helpers.
// Source: odoo-old/addons/certificate/models/certificate.py (pinned
// 67611077d3ee)
//   scope selection                  :42-50
//   _compute_pem_certificate         :211-252
//   _compute_is_valid                :254-264
//   _search_is_valid                 :266-276
//   _constrains_certificate_key_compatibility :278-303
//   _constrains_certificate_loaded    :305-314
//   _get_der_certificate_bytes       :511-523
//   _get_fingerprint_bytes           :525-540
//   _get_signature_bytes             :542-554
//   _get_public_key_numbers_bytes    :556-575
//   _get_public_key_bytes            :577-608
//   _sign                            :610-629

import { timingSafeEqual, X509Certificate } from 'node:crypto';

import type { KeyReference } from './key-parse';
import {
  getKeyPublicKeyBytes,
  getKeyPublicKeyNumbersBytes,
  numbersPublicKeyBytesWithKey,
} from './key-parse';
import { assertHashingAlgorithm } from './key-sign';
import { CertificateError } from './errors';
import { getFormattedValue, toByteArray, type Formatting } from './formatting';
import { parseCertificateContent, type CertificateFormat, type Pkcs12Decoder } from './pem';
import { certificateFingerprint, parseCertificatePem } from './x509';

/** The certificate scope selection (certificate.py:42-50). */
export const CERTIFICATE_SCOPES = ['general', 'ca'] as const;
export type CertificateScope = (typeof CERTIFICATE_SCOPES)[number];

/** Message when a certificate with a password cannot be parsed (certificate.py:230-232). */
export const CERTIFICATE_LOADING_ERROR =
  'This certificate could not be loaded. Either the content or the password is erroneous.';

/** Message when content exists without a loaded PEM and no loading error (certificate.py:311-312). */
export const CERTIFICATE_PASSWORD_REQUIRED_ERROR =
  'This certificate could not be loaded. Please provide the certificate password.';

/** One leaf of an Odoo domain. */
export type OdooDomainLeaf = readonly [field: string, operator: string, value: unknown];
/** An Odoo domain. */
export type CertificateDomain = readonly OdooDomainLeaf[];

/** The stored fields _compute_pem_certificate writes. */
export interface CertificateFields {
  readonly pemCertificate: string | null;
  readonly subjectCommonName: string | null;
  readonly contentFormat: CertificateFormat | null;
  readonly dateStart: Date | null;
  readonly dateEnd: Date | null;
  readonly serialNumber: string | null;
  /** Empty string when loaded, null when empty, the message on failure. */
  readonly loadingError: string | null;
}

function resetFields(): CertificateFields {
  return {
    pemCertificate: null,
    subjectCommonName: null,
    contentFormat: null,
    dateStart: null,
    dateEnd: null,
    serialNumber: null,
    loadingError: null,
  };
}

/**
 * _compute_pem_certificate (certificate.py:211-252): decode the content, keep
 * the leaf certificate as normalized PEM and fill its subject, serial and
 * validity dates. A content that does not load resets every field; a password
 * that was supplied adds the loading error.
 */
export function computeCertificateFields(
  content: Uint8Array | null | undefined,
  pkcs12Password?: string,
  decodePkcs12?: Pkcs12Decoder,
): CertificateFields {
  if (!content || content.length === 0) {
    return resetFields();
  }
  const parsed = parseCertificateContent(content, pkcs12Password, decodePkcs12);
  if (!parsed.leafPem) {
    return {
      ...resetFields(),
      loadingError: pkcs12Password ? CERTIFICATE_LOADING_ERROR : null,
    };
  }
  const certificate = parseCertificatePem(parsed.leafPem);
  return {
    pemCertificate: certificate.pem,
    subjectCommonName: certificate.subjectCommonName ?? certificate.serialNumber,
    contentFormat: parsed.format,
    dateStart: certificate.notBefore,
    dateEnd: certificate.notAfter,
    serialNumber: certificate.serialNumber,
    loadingError: '',
  };
}

/**
 * _compute_is_valid (certificate.py:254-264): valid when both dates exist, no
 * loading error is set and start <= now <= end (bounds inclusive).
 */
export function computeIsValid(
  fields: Pick<CertificateFields, 'dateStart' | 'dateEnd' | 'loadingError'>,
  now: Date = new Date(),
): boolean {
  if (!fields.dateStart || !fields.dateEnd || fields.loadingError) {
    return false;
  }
  return fields.dateStart <= now && now <= fields.dateEnd;
}

/**
 * _search_is_valid (certificate.py:266-276): only the 'in' operator is
 * implemented and the searched value is ignored, like Odoo. Null means
 * NotImplemented.
 */
export function searchIsValidDomain(
  operator: string,
  now: Date = new Date(),
): CertificateDomain | null {
  if (operator !== 'in') {
    return null;
  }
  return [
    ['pem_certificate', '!=', false],
    ['date_start', '<=', now],
    ['date_end', '>=', now],
    ['loading_error', '=', ''],
  ];
}

/**
 * _constrains_certificate_loaded (certificate.py:305-314): a content that did
 * not produce a PEM is an error; the stored loading error wins over the
 * generic password message.
 */
export function checkCertificateLoaded(fields: {
  readonly content?: Uint8Array | null;
  readonly pemCertificate: string | null;
  readonly loadingError: string | null;
}): string | null {
  if (!fields.content || fields.pemCertificate) {
    return null;
  }
  return fields.loadingError || CERTIFICATE_PASSWORD_REQUIRED_ERROR;
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(left), Buffer.from(right));
}

/**
 * _constrains_certificate_key_compatibility (certificate.py:278-303): the
 * certificate's public key must equal the linked private and public keys.
 * Returns the ValidationError message, or null when compatible.
 */
export function checkCertificateKeyCompatibility(input: {
  readonly certificatePem: string;
  readonly privateKey?: KeyReference | null;
  readonly publicKey?: KeyReference | null;
}): string | null {
  const certificate = new X509Certificate(input.certificatePem);
  const certificatePublicKey = toByteArray(
    certificate.publicKey.export({ type: 'spki', format: 'pem' }),
  );

  if (input.privateKey) {
    if (input.privateKey.loadingError) {
      return input.privateKey.loadingError;
    }
    const privatePublic = getKeyPublicKeyBytes(input.privateKey, 'pem', '');
    if (!constantTimeEqual(privatePublic, certificatePublicKey)) {
      return 'The certificate and private key are not compatible.';
    }
  }
  if (input.publicKey) {
    if (input.publicKey.loadingError) {
      return input.publicKey.loadingError;
    }
    const publicPublic = getKeyPublicKeyBytes(input.publicKey, 'pem', '');
    if (!constantTimeEqual(publicPublic, certificatePublicKey)) {
      return 'The certificate and public key are not compatible.';
    }
  }
  return null;
}

/** _get_der_certificate_bytes (certificate.py:511-523): the certificate DER, formatted. */
export function getDerCertificateBytes(
  certificatePem: string,
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  const certificate = parseCertificatePem(certificatePem);
  return getFormattedValue(certificate.der, formatting);
}

/** _get_fingerprint_bytes (certificate.py:525-540): a sha1/sha256 digest, formatted. */
export function getFingerprintBytes(
  certificatePem: string,
  hashingAlgorithm = 'sha256',
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  const certificate = parseCertificatePem(certificatePem);
  assertHashingAlgorithm(hashingAlgorithm, 'hashing');
  return getFormattedValue(certificateFingerprint(certificate.der, hashingAlgorithm), formatting);
}

/** _get_signature_bytes (certificate.py:542-554): the certificate signature, formatted. */
export function getSignatureBytes(
  certificatePem: string,
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  const certificate = parseCertificatePem(certificatePem);
  return getFormattedValue(certificate.signature, formatting);
}

/**
 * _get_public_key_bytes (certificate.py:577-608): the linked key's public key
 * when one is set, otherwise the certificate's own; SPKI DER for encoding
 * 'der', PEM otherwise.
 */
export function getCertificatePublicKeyBytes(
  certificatePem: string,
  key: KeyReference | null = null,
  encoding = 'der',
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  if (key) {
    return getKeyPublicKeyBytes(key, encoding, formatting);
  }
  let publicKey;
  try {
    publicKey = new X509Certificate(certificatePem).publicKey;
  } catch {
    throw new CertificateError('The public key from the certificate could not be loaded.');
  }
  return getFormattedValue(
    toByteArray(publicKey.export({ type: 'spki', format: encoding === 'der' ? 'der' : 'pem' })),
    formatting,
  );
}

/**
 * _get_public_key_numbers_bytes (certificate.py:556-575): the linked key's
 * numbers when one is set, otherwise the certificate public key's numbers.
 */
export function getCertificatePublicKeyNumbersBytes(
  certificatePem: string,
  key: KeyReference | null = null,
  formatting: Formatting = 'encodebytes',
): [Uint8Array, Uint8Array] {
  if (key) {
    return getKeyPublicKeyNumbersBytes(key, formatting);
  }
  return numbersPublicKeyBytesWithKey(
    getCertificatePublicKeyBytes(certificatePem, null, 'pem', ''),
    formatting,
  );
}

/**
 * _sign (certificate.py:610-629): the guards before delegating to the private
 * key. Returns the UserError message, or null when signing may proceed.
 */
export function certificateSigningError(state: {
  readonly isValid: boolean;
  readonly loadingError: string | null;
  readonly hasPrivateKey: boolean;
}): string | null {
  if (!state.isValid) {
    return state.loadingError || 'This certificate is not valid, its validity has expired.';
  }
  if (!state.hasPrivateKey) {
    return 'No private key linked to the certificate, it is required to sign documents.';
  }
  return null;
}
