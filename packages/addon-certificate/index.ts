// Public entry point: pure ports of Odoo 20 certificate behavior
// (certificate.certificate and certificate.key parsing, chain, validity and
// cryptographic decisions). Implementation lives in lib/ and is private
// (packages/README.md). The ORM writes, file I/O, controllers and the SSL
// HTTP adapter are not ported; docs/diff/certificate.md maps every method to
// ported, gap or out of scope.

export type { CertificateErrorKind } from './lib/errors';
export { CertificateError } from './lib/errors';

export type { Formatting } from './lib/formatting';
export { encodebytes, getFormattedValue, intToBytes } from './lib/formatting';

export type { CertificateInfo } from './lib/x509';
export {
  certificateFingerprint,
  derToPem,
  parseCertificate,
  parseCertificatePem,
  pemToDer,
  splitPemCertificates,
  splitPemPrivateKeys,
} from './lib/x509';

export type {
  CertificateFormat,
  DecodedPkcs12,
  ParsedCertificateContent,
  Pkcs12Decoder,
} from './lib/pem';
export {
  certificatePrivateKeyName,
  extractPrivateKeyPem,
  parseCertificateContent,
  parsePemCertificateBundle,
} from './lib/pem';

export type { KeyFields, KeyReference } from './lib/key-parse';
export {
  checkKeyLoadingError,
  computeKeyFields,
  DEFAULT_KEY_NAME,
  getKeyPublicKeyBytes,
  getKeyPublicKeyNumbersBytes,
  KEY_LOADING_ERROR,
  numbersPublicKeyBytesWithKey,
} from './lib/key-parse';

export type { HashingAlgorithm } from './lib/key-sign';
export {
  assertHashingAlgorithm,
  decryptWithKey,
  signWithKey,
  signWithKeyReference,
  verifyWithKey,
  verifyWithKeyReference,
} from './lib/key-sign';

export type {
  CurveName,
  GeneratedKey,
  GenerateEcKeyOptions,
  GenerateEd25519KeyOptions,
  GenerateRsaKeyOptions,
} from './lib/key-generate';
export {
  generateEcPrivateKey,
  generateEd25519PrivateKey,
  generateRsaPrivateKey,
  SUPPORTED_CURVES,
} from './lib/key-generate';

export type {
  CertificateDomain,
  CertificateFields,
  CertificateScope,
  OdooDomainLeaf,
} from './lib/certificate-fields';
export {
  CERTIFICATE_LOADING_ERROR,
  CERTIFICATE_PASSWORD_REQUIRED_ERROR,
  CERTIFICATE_SCOPES,
  certificateSigningError,
  checkCertificateKeyCompatibility,
  checkCertificateLoaded,
  computeCertificateFields,
  computeIsValid,
  getCertificatePublicKeyBytes,
  getCertificatePublicKeyNumbersBytes,
  getDerCertificateBytes,
  getFingerprintBytes,
  getSignatureBytes,
  searchIsValidDomain,
} from './lib/certificate-fields';

export type {
  CaCertificateValues,
  ExistingCertificateIdentity,
  IssuerCertificateCandidate,
  IssuerCertificateSubject,
} from './lib/certificate-chain';
export {
  buildCertificateChain,
  extractAndFilterChain,
  planMissingCaValues,
  selectIssuerCertificate,
} from './lib/certificate-chain';
