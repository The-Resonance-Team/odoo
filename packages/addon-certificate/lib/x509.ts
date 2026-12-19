// X.509 certificate parsing without an ASN.1 dependency.
// Odoo uses `cryptography` for the same operations:
// Source: odoo-old/addons/certificate/models/certificate.py (pinned
// 67611077d3ee)
//   _get_subject_key_identifier   :316-321
//   _get_authority_key_identifier :323-328
//   _get_common_name              :330-336
//   _compute_pem_certificate     :211-252 (serial, subject, dates)
//   _get_der_certificate_bytes   :511-523
//   _get_fingerprint_bytes       :525-540
//   _get_signature_bytes         :542-554

import { X509Certificate, createHash } from 'node:crypto';

import { equalBytes, readDerNode, type DerNode } from './asn1';

const COMMON_NAME_OID = Uint8Array.of(0x55, 0x04, 0x03);
const SUBJECT_KEY_IDENTIFIER_OID = Uint8Array.of(0x55, 0x1d, 0x0e);
const AUTHORITY_KEY_IDENTIFIER_OID = Uint8Array.of(0x55, 0x1d, 0x23);

const PEM_CERTIFICATE_PATTERN = /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g;
const PEM_PRIVATE_KEY_PATTERN = /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----[\s\S]*?-----END \1-----/g;

/** Parsed certificate data used by the addon decisions. */
export interface CertificateInfo {
  readonly der: Uint8Array;
  readonly pem: string;
  /** Decimal string, as Odoo stores the Python int in a Char field. */
  readonly serialNumber: string;
  readonly subjectCommonName: string | null;
  readonly issuerCommonName: string | null;
  /** Full DER Name, for exact issuer/subject comparisons. */
  readonly subjectName: Uint8Array;
  readonly issuerName: Uint8Array;
  readonly notBefore: Date;
  readonly notAfter: Date;
  readonly subjectKeyIdentifier: Uint8Array | null;
  readonly authorityKeyIdentifier: Uint8Array | null;
  readonly signature: Uint8Array;
  readonly publicKeyPem: string;
  readonly publicKeyDer: Uint8Array;
}

function decodeDirectoryString(node: DerNode): string {
  switch (node.tag) {
    case 0x0c: // UTF8String
      return new TextDecoder('utf-8').decode(node.value);
    case 0x1e: // BMPString
      return new TextDecoder('utf-16be').decode(node.value);
    case 0x13: // PrintableString
    case 0x12: // NumericString
    case 0x16: // IA5String
    case 0x1a: // VisibleString
    case 0x14: // TeletexString
    default:
      return new TextDecoder('latin1').decode(node.value);
  }
}

/** All common-name attributes of a DER Name, in encoding order. */
function commonNames(name: DerNode): string[] {
  const values: string[] = [];
  for (const rdn of name.children) {
    for (const attribute of rdn.children) {
      const [oid, value] = attribute.children;
      if (oid && value && equalBytes(oid.value, COMMON_NAME_OID)) {
        values.push(decodeDirectoryString(value));
      }
    }
  }
  return values;
}

function integerToBigInt(value: Uint8Array): bigint {
  if (value.length === 0) {
    return 0n;
  }
  let result = BigInt(`0x${Buffer.from(value).toString('hex')}`);
  if ((value[0] & 0x80) !== 0) {
    result -= 1n << BigInt(value.length * 8);
  }
  return result;
}

/**
 * Extension value by OID, mirroring `extensions.get_extension_for_oid`:
 * null when the extension is absent or duplicated.
 */
function extensionValue(tbs: DerNode, oid: Uint8Array): Uint8Array | null {
  const wrapper = tbs.children.find((child) => child.tag === 0xa3);
  const sequence = wrapper?.children[0];
  if (!sequence) {
    return null;
  }
  const matches = sequence.children.filter((extension) => {
    const id = extension.children[0];
    return id !== undefined && equalBytes(id.value, oid);
  });
  if (matches.length !== 1) {
    return null;
  }
  const extnValue = matches[0].children[matches[0].children.length - 1];
  return extnValue?.tag === 0x04 ? extnValue.value : null;
}

/** _get_subject_key_identifier (certificate.py:316-321): the SKI digest or null. */
function subjectKeyIdentifier(tbs: DerNode): Uint8Array | null {
  const value = extensionValue(tbs, SUBJECT_KEY_IDENTIFIER_OID);
  if (!value) {
    return null;
  }
  try {
    const inner = readDerNode(value).node;
    return inner.tag === 0x04 ? inner.value : null;
  } catch {
    return null;
  }
}

/** _get_authority_key_identifier (certificate.py:323-328): the AKI key id or null. */
function authorityKeyIdentifier(tbs: DerNode): Uint8Array | null {
  const value = extensionValue(tbs, AUTHORITY_KEY_IDENTIFIER_OID);
  if (!value) {
    return null;
  }
  try {
    const inner = readDerNode(value).node;
    if (inner.tag !== 0x30) {
      return null;
    }
    return inner.children.find((child) => child.tag === 0x80)?.value ?? null;
  } catch {
    return null;
  }
}

/**
 * Parse one DER certificate; throws when it is not a valid X.509 certificate.
 * Source: certificate.py:211-252 (fields), 316-336 (names and identifiers),
 * 511-554 (DER, signature).
 */
export function parseCertificate(der: Uint8Array): CertificateInfo {
  const certificate = new X509Certificate(der);
  const root = readDerNode(der).node;
  const [tbs, , signatureValue] = root.children;
  if (!tbs || !signatureValue) {
    throw new Error('Invalid X.509 certificate structure');
  }

  let index = 0;
  if (tbs.children[index]?.tag === 0xa0) {
    index += 1; // version
  }
  const serial = tbs.children[index];
  index += 1;
  index += 1; // signature algorithm
  const issuer = tbs.children[index];
  index += 1;
  index += 1; // validity, read from X509Certificate below
  const subject = tbs.children[index];
  if (!serial || !issuer || !subject) {
    throw new Error('Invalid X.509 certificate structure');
  }

  const subjectCommonName = commonNames(subject)[0] ?? null;
  const signature = signatureValue.value.subarray(1);

  return {
    der: new Uint8Array(der),
    pem: derToPem(der),
    serialNumber: integerToBigInt(serial.value).toString(),
    subjectCommonName,
    issuerCommonName: commonNames(issuer)[0] ?? null,
    subjectName: subject.bytes,
    issuerName: issuer.bytes,
    notBefore: certificate.validFromDate,
    notAfter: certificate.validToDate,
    subjectKeyIdentifier: subjectKeyIdentifier(tbs),
    authorityKeyIdentifier: authorityKeyIdentifier(tbs),
    signature: new Uint8Array(signature),
    publicKeyPem: certificate.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    publicKeyDer: new Uint8Array(certificate.publicKey.export({ type: 'spki', format: 'der' })),
  };
}

/** Parse a PEM certificate. */
export function parseCertificatePem(pem: string | Uint8Array): CertificateInfo {
  return parseCertificate(pemToDer(pem));
}

/** The raw digest Odoo's `cert.fingerprint(hash)` returns (certificate.py:525-540). */
export function certificateFingerprint(der: Uint8Array, algorithm: 'sha1' | 'sha256'): Uint8Array {
  return new Uint8Array(createHash(algorithm).update(der).digest());
}

/**
 * Base64 PEM with 64-character lines, the shape `cryptography` re-serializes
 * to (certificate.py:338-372).
 */
export function derToPem(der: Uint8Array): string {
  const base64 = Buffer.from(der).toString('base64');
  const lines = base64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN CERTIFICATE-----\n${lines.join('\n')}\n-----END CERTIFICATE-----\n`;
}

/** Decode the base64 body of a PEM document (the first block when several are present). */
export function pemToDer(pem: string | Uint8Array): Uint8Array {
  const text = typeof pem === 'string' ? pem : new TextDecoder('latin1').decode(pem);
  const body = text
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  return new Uint8Array(Buffer.from(body, 'base64'));
}

/** Every CERTIFICATE block of a PEM document, in order (certificate.py:338-372). */
export function splitPemCertificates(content: string | Uint8Array): string[] {
  const text = typeof content === 'string' ? content : new TextDecoder('latin1').decode(content);
  return text.match(PEM_CERTIFICATE_PATTERN) ?? [];
}

/** Every private-key block of a PEM document, in order (certificate.py:170-208). */
export function splitPemPrivateKeys(content: string | Uint8Array): string[] {
  const text = typeof content === 'string' ? content : new TextDecoder('latin1').decode(content);
  return text.match(PEM_PRIVATE_KEY_PATTERN) ?? [];
}
