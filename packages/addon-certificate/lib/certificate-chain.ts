// Pure ports of certificate.certificate chain handling.
// Source: odoo-old/addons/certificate/models/certificate.py (pinned
// 67611077d3ee)
//   _compute_issuer_cert_id       :108-168
//   _extract_and_filter_chain     :393-422
//   _parse_chain_missing_ca_vals  :454-509
//   _get_certificate_chain       :631-645
//
// The record searches and creates around these decisions stay with the
// caller (docs/diff/certificate.md).

import { X509Certificate } from 'node:crypto';

import { equalBytes } from './asn1';
import type { Pkcs12Decoder } from './pem';
import { parseCertificateContent } from './pem';
import { parseCertificatePem, type CertificateInfo } from './x509';

function hex(value: Uint8Array): string {
  return Buffer.from(value).toString('hex');
}

/**
 * _extract_and_filter_chain (certificate.py:393-422): from a bundle, keep
 * only the certificates forming the leaf chain, following Authority Key
 * Identifier to Subject Key Identifier upwards. Returns [null] when the leaf
 * cannot be parsed.
 */
export function extractAndFilterChain(
  content: Uint8Array,
  password?: string | Uint8Array,
  decodePkcs12?: Pkcs12Decoder,
): (string | null)[] {
  const { leafPem, additionalPems } = parseCertificateContent(content, password, decodePkcs12);
  if (!leafPem) {
    return [null];
  }

  const skiCertMap = new Map<string, CertificateInfo>();
  for (const pem of additionalPems) {
    const certificate = parseCertificatePem(pem);
    if (certificate.subjectKeyIdentifier) {
      skiCertMap.set(hex(certificate.subjectKeyIdentifier), certificate);
    }
  }

  const leaf = parseCertificatePem(leafPem);
  const chain: CertificateInfo[] = [leaf];
  let current = leaf;
  for (;;) {
    const authorityKeyIdentifier = current.authorityKeyIdentifier;
    if (!authorityKeyIdentifier) {
      break;
    }
    const parent = skiCertMap.get(hex(authorityKeyIdentifier));
    if (!parent || chain.some((certificate) => equalBytes(certificate.der, parent.der))) {
      break;
    }
    chain.push(parent);
    current = parent;
  }
  return chain.map((certificate) => certificate.pem);
}

/** An existing certificate identity, as the Odoo search_read returns it. */
export interface ExistingCertificateIdentity {
  readonly serialNumber: string | null;
  readonly subjectCommonName: string | null;
}

/** Values to create for a missing CA certificate (certificate.py:462-472). */
export interface CaCertificateValues {
  readonly name: string;
  readonly companyId: number;
  readonly serialNumber: string;
  readonly subjectCommonName: string;
  readonly content: string;
  readonly scope: 'ca';
  readonly active: false;
}

/**
 * _parse_chain_missing_ca_vals (certificate.py:454-509): turn the filtered
 * chain into create values for the CAs not already stored. Deduplicates by
 * (serial number, subject common name), both against the existing records
 * and within the chain.
 */
export function planMissingCaValues(
  chain: readonly (string | null)[],
  existing: readonly ExistingCertificateIdentity[],
  companyId: number,
): CaCertificateValues[] {
  const [, ...caPems] = chain;
  const pems = caPems.filter((pem): pem is string => Boolean(pem));
  if (pems.length === 0) {
    return [];
  }

  const data = pems.map((pem) => {
    const certificate = parseCertificatePem(pem);
    const subject = certificate.subjectCommonName ?? certificate.serialNumber;
    return {
      name: `${subject} (CA)`,
      companyId,
      serialNumber: certificate.serialNumber,
      subjectCommonName: subject,
      content: pem,
      scope: 'ca' as const,
      active: false as const,
    };
  });

  const known = new Set(
    existing.map((record) => `${record.serialNumber}\u0000${record.subjectCommonName}`),
  );
  const planned: CaCertificateValues[] = [];
  for (const values of data) {
    const key = `${values.serialNumber}\u0000${values.subjectCommonName}`;
    if (!known.has(key)) {
      planned.push(values);
      known.add(key);
    }
  }
  return planned;
}

/** A candidate issuer certificate (the fields _compute_issuer_cert_id reads). */
export interface IssuerCertificateCandidate {
  readonly id: number;
  readonly companyId: number | null;
  readonly subjectCommonName: string | null;
  readonly pemCertificate: string | null;
  readonly dateEnd: Date | null;
}

/** The certificate whose issuer is looked up. */
export interface IssuerCertificateSubject {
  readonly id?: number;
  readonly companyId: number | null;
  readonly pemCertificate: string | null;
}

function isIssuedBy(certificate: CertificateInfo, issuerPem: string): boolean {
  try {
    const issuer = new X509Certificate(issuerPem);
    if (!equalBytes(certificate.issuerName, parseCertificatePem(issuerPem).subjectName)) {
      return false;
    }
    return new X509Certificate(certificate.der).verify(issuer.publicKey);
  } catch {
    return false;
  }
}

/**
 * _compute_issuer_cert_id (certificate.py:108-168): pick the issuer among
 * same-company, same-subject candidates sorted by furthest expiration,
 * preferring a certificate whose key signed this one and falling back to a
 * Subject Key Identifier matching the expected Authority Key Identifier.
 */
export function selectIssuerCertificate(
  certificate: IssuerCertificateSubject,
  candidates: readonly IssuerCertificateCandidate[],
  now: Date = new Date(),
): number | null {
  if (!certificate.pemCertificate) {
    return null;
  }
  let loaded: CertificateInfo;
  try {
    loaded = parseCertificatePem(certificate.pemCertificate);
  } catch {
    return null;
  }
  const issuerCommonName = loaded.issuerCommonName;
  if (!issuerCommonName) {
    return null;
  }

  const possibleParents = candidates
    .filter(
      (candidate) =>
        candidate.companyId === certificate.companyId &&
        candidate.subjectCommonName === issuerCommonName &&
        candidate.pemCertificate &&
        candidate.id !== certificate.id,
    )
    .sort((left, right) => {
      const leftDate = (left.dateEnd ?? now).getTime();
      const rightDate = (right.dateEnd ?? now).getTime();
      return rightDate - leftDate;
    });

  for (const candidate of possibleParents) {
    if (candidate.pemCertificate && isIssuedBy(loaded, candidate.pemCertificate)) {
      return candidate.id;
    }
  }

  const expectedSubjectKeyIdentifier = loaded.authorityKeyIdentifier;
  if (expectedSubjectKeyIdentifier) {
    for (const candidate of possibleParents) {
      if (!candidate.pemCertificate) {
        continue;
      }
      try {
        const ski = parseCertificatePem(candidate.pemCertificate).subjectKeyIdentifier;
        if (ski && equalBytes(ski, expectedSubjectKeyIdentifier)) {
          return candidate.id;
        }
      } catch {
        // An unreadable candidate cannot be the issuer.
      }
    }
  }
  return null;
}

/**
 * _get_certificate_chain (certificate.py:631-645): walk issuer links from the
 * certificate up to the root, stopping on a missing or repeated issuer.
 */
export function buildCertificateChain(
  startId: number,
  issuerById: ReadonlyMap<number, number | null | undefined>,
): number[] {
  const chain = [startId];
  for (;;) {
    const issuer = issuerById.get(chain[chain.length - 1]);
    if (issuer === null || issuer === undefined || chain.includes(issuer)) {
      return chain;
    }
    chain.push(issuer);
  }
}
