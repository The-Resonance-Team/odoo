// PEM bundle handling for certificates and keys.
// Source: odoo-old/addons/certificate/models/certificate.py (pinned
// 67611077d3ee)
//   _parse_pem_certificate_bundle :338-372
//   _parse_certificate_content    :374-391
//   _compute_private_key         :170-208 (the key extraction half)
//
// PKCS12 decoding has no Bun/Node API: the caller can inject a decoder
// (`decodePkcs12`) so the Odoo attempt order (DER, PKCS12, PEM) is preserved.
// Without one the PKCS12 step is a documented gap (docs/diff/certificate.md).

import { createPrivateKey, createPublicKey, X509Certificate } from 'node:crypto';

import { derToPem, splitPemCertificates, splitPemPrivateKeys } from './x509';

export type CertificateFormat = 'der' | 'pem' | 'pkcs12';

/** Result of decoding a certificate's binary content. */
export interface ParsedCertificateContent {
  readonly leafPem: string | null;
  readonly additionalPems: readonly string[];
  readonly format: CertificateFormat | null;
}

/** A decoded PKCS12 archive; supplied by the caller because the runtime has no decoder. */
export interface DecodedPkcs12 {
  readonly keyPem?: string | null;
  readonly leafPem: string | null;
  readonly additionalPems?: readonly string[];
}

/** Caller-supplied PKCS12 decoder (for example an OpenSSL binding or a WASM ASN.1 library). */
export type Pkcs12Decoder = (
  content: Uint8Array,
  password?: string | Uint8Array,
) => DecodedPkcs12 | null;

function passphrase(password?: string | Uint8Array | null): string | Buffer | undefined {
  if (!password) {
    return undefined;
  }
  return typeof password === 'string' ? password : Buffer.from(password);
}

/**
 * _parse_pem_certificate_bundle (certificate.py:338-372): split the PEM
 * bundle into certificates and, when a private key loads, move the matching
 * certificate to the front. Without a key the original order is kept.
 */
export function parsePemCertificateBundle(
  decodedContent: string | Uint8Array,
  password?: string | Uint8Array,
): string[] {
  const blocks = splitPemCertificates(decodedContent);
  if (blocks.length === 0) {
    throw new Error('The PEM content does not contain a certificate.');
  }
  const certificates = blocks.map((block) => {
    try {
      return new X509Certificate(block);
    } catch {
      throw new Error('The PEM content contains an invalid certificate.');
    }
  });

  let privateKey = null;
  for (const keyBlock of splitPemPrivateKeys(decodedContent)) {
    try {
      privateKey = createPrivateKey({
        key: keyBlock,
        format: 'pem',
        passphrase: passphrase(password),
      });
      break;
    } catch {
      // The bundle might only contain certificates, or the password is missing or wrong.
    }
  }

  if (!privateKey) {
    return certificates.map((certificate) => derToPem(certificate.raw));
  }

  const target = createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }).toString();
  const ordered: string[] = [];
  for (const certificate of certificates) {
    const block = derToPem(certificate.raw);
    if (certificate.publicKey.export({ type: 'spki', format: 'pem' }).toString() === target) {
      ordered.unshift(block);
    } else {
      ordered.push(block);
    }
  }
  return ordered;
}

/**
 * _parse_certificate_content (certificate.py:374-391): try DER, then PKCS12
 * (through the caller's decoder), then a PEM bundle. Null fields when none
 * of them loads.
 */
export function parseCertificateContent(
  content: Uint8Array,
  password?: string | Uint8Array,
  decodePkcs12?: Pkcs12Decoder,
): ParsedCertificateContent {
  try {
    const certificate = new X509Certificate(content);
    if (Buffer.from(certificate.raw).equals(Buffer.from(content))) {
      return { leafPem: derToPem(certificate.raw), additionalPems: [], format: 'der' };
    }
  } catch {
    // Not DER.
  }

  if (decodePkcs12) {
    try {
      const decoded = decodePkcs12(content, password);
      if (decoded) {
        return {
          leafPem: decoded.leafPem,
          additionalPems: decoded.additionalPems ?? [],
          format: 'pkcs12',
        };
      }
    } catch {
      // Not PKCS12 for this decoder.
    }
  }

  try {
    const [leaf = null, ...additionalPems] = parsePemCertificateBundle(content, password);
    return { leafPem: leaf, additionalPems, format: 'pem' };
  } catch {
    return { leafPem: null, additionalPems: [], format: null };
  }
}

/**
 * The key extraction of _compute_private_key (certificate.py:184-198): for a
 * PEM or PKCS12 content, return the private key as unencrypted PKCS8 PEM, or
 * null when no key can be loaded. PKCS12 again needs the caller's decoder.
 */
export function extractPrivateKeyPem(
  content: Uint8Array,
  format: CertificateFormat | null,
  password?: string | Uint8Array,
  decodePkcs12?: Pkcs12Decoder,
): string | null {
  let key = null;
  if (format === 'pkcs12') {
    const decoded = decodePkcs12?.(content, password);
    return decoded?.keyPem ?? null;
  }
  if (format === 'pem') {
    for (const block of splitPemPrivateKeys(content)) {
      try {
        key = createPrivateKey({ key: block, format: 'pem', passphrase: passphrase(password) });
        break;
      } catch {
        // Try the next block.
      }
    }
  }
  if (!key) {
    return null;
  }
  return key.export({ type: 'pkcs8', format: 'pem' }).toString();
}

/**
 * The key name built by _compute_private_key (certificate.py:201):
 * `(subject_common_name or name or "") + ".key"`.
 */
export function certificatePrivateKeyName(
  subjectCommonName: string | null,
  name: string | null,
): string {
  return `${subjectCommonName || name || ''}.key`;
}
