# Certificate

## Scope

Odoo 20 `certificate` manages X.509 certificates and cryptographic keys:
parsing uploaded content into a leaf certificate, extracting its subject,
serial number and validity dates, ordering PEM bundles by their private key,
building the issuer chain, planning the archived CA records, and signing,
verifying, decrypting and generating keys.

The rewrite adds `packages/addon-certificate`: one root entry point,
`packages/addon-certificate/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-certificate` sits in tier 1 and imports no other addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/certificate/`). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-certificate` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. The rewrite has no ASN.1 dependency, so DER names and extensions are
read by `lib/asn1.ts` and `lib/x509.ts`; `lib/key-*.ts` uses Bun's
`node:crypto`.

## Method mapping

### `certificate.key` (`models/key.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `STR_TO_HASH` | `13-16` | `HashingAlgorithm`, `assertHashingAlgorithm` | **Ported**: only `sha1` and `sha256`; the exact UserError message is preserved. |
| `STR_TO_CURVE` | `18-20` | `SUPPORTED_CURVES` | **Ported**: only `SECP256R1`, bound to Node's `prime256v1`. |
| `_get_formatted_value` | `23-29` | `getFormattedValue` | **Ported**: `encodebytes` folds base64 at 76 characters with a trailing newline per line, `base64` is unfolded, anything else is raw. |
| `_int_to_bytes` | `32-33` | `intToBytes` | **Ported**: minimal big-endian bytes, so zero is empty; little-endian is also supported. |
| Fields, defaults and `active` | `36-66` | `DEFAULT_KEY_NAME` | **Out of scope**: storage and ORM defaults. The `"New key"` default is exported as a constant. |
| `_compute_pem_key` | `68-115` | `computeKeyFields` | **Ported** for the decisions: handlers are tried in Odoo order (DER private, PEM private, DER public, PEM public), `public` records which loaded, a loaded key is re-serialized to SPKI PEM (public) or PKCS8 PEM (private), and an unloadable content stores the exact loading error. Odoo's `BestAvailableEncryption` is OpenSSL's PBES2 AES-256-CBC here. Odoo cases: `test_key_loading_wrong_password`, `test_ec_key_generated`, `test_rsa_key_generated`, `test_ed25519_key_generated`. |
| `_sign` | `117-145` | `signWithKeyReference` | **Ported**: a public key cannot sign, a loading error is `name - error`, then delegates. |
| `_verify` | `147-163` | `verifyWithKeyReference` | **Ported**: a private key cannot verify, a loading error is `name - error`, then delegates. |
| `_get_public_key_numbers_bytes` | `165-180` | `getKeyPublicKeyNumbersBytes` | **Ported**: reads the PEM public key and returns the formatted numbers. |
| `_get_public_key_bytes` | `182-215` | `getKeyPublicKeyBytes` | **Ported**: SPKI DER for `encoding='der'`, SPKI PEM otherwise, then formatted. |
| `_decrypt` | `217-247` | `decryptWithKey` | **Ported**: public key refused, hash validated, the PKCS8 PEM key is loaded without a password like Odoo, only RSA is supported, RSA-OAEP with MGF1 of the same hash, UTF-8 decoded. |
| `_sign_with_key` | `249-299` | `signWithKey` | **Ported**: hash validated, key load failure is a UserError, ECDSA, RSA PKCS#1 v1.5 or Ed25519 by key type, then formatted. Odoo's `type(private_key)` in the unsupported message becomes the Node key type. |
| `_verify_with_key` | `301-357` | `verifyWithKey` | **Ported**: public key load failure is a UserError; EC/RSA validate the algorithm while Ed25519 ignores it, exactly like Odoo; a bad signature is false. |
| `_numbers_public_key_bytes_with_key` | `359-389` | `numbersPublicKeyBytesWithKey` | **Ported**: EC gives `(x, y)`, RSA gives `(e, n)`, each minimal big-endian then formatted; other key types are a UserError. |
| `_generate_ec_private_key` | `391-418` | `generateEcPrivateKey` | **Ported**: curve validated, P-256 key generated and exported as PKCS8 PEM, encrypted with the password when given. Returns the values to create; the ORM create is the caller's. |
| `_generate_rsa_private_key` | `420-454` | `generateRsaPrivateKey` | **Ported**: the exponent (65537 or 3) and the 512 minimum are validated with the exact messages (including Odoo's "512 bytes" wording), then the key is generated. |
| `_generate_ed25519_private_key` | `456-480` | `generateEd25519PrivateKey` | **Ported**: Ed25519 key generated and exported as PKCS8 PEM. |
| `_check_key_loading_error` | `482-486` | `checkKeyLoadingError` | **Ported**: raises a ValidationError carrying the loading error. |

### `certificate.certificate` (`models/certificate.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields, `_order` and `scope` selection | `19-106` | `CERTIFICATE_SCOPES` | **Out of scope**: storage and ordering. The `general`/`ca` selection values are exported. |
| `_compute_issuer_cert_id` | `108-168` | `selectIssuerCertificate` | **Ported** for the decision: same-company and same issuer-CN candidates (never itself), sorted by furthest `date_end` (missing dates as now), first candidate whose subject name equals the issuer name and whose key verifies the signature, else the candidate whose SKI equals the expected AKI. The record search and the `active_test=False` context are the caller's. Odoo case: `test_pem_chain_extraction` (issuer links). |
| `_compute_private_key` | `170-208` | `extractPrivateKeyPem`, `certificatePrivateKeyName` | **Ported** for the decisions: no PEM clears the key; a PEM bundle's key is loaded with the certificate password; a PKCS12 key needs the caller decoder; the key is re-exported unencrypted PKCS8 and named `(subject or name) + ".key"`. The attachment search/create is **out of scope**. Odoo case: `test_unrelated_certificates_filtered` (private key auto-computed). |
| `_compute_pem_certificate` | `211-252` | `computeCertificateFields` | **Ported**: empty content resets every field; an unloadable content resets them and stores the loading error only when a password was given; a loaded leaf stores normalized PEM, subject CN (or serial), format, start/end dates, decimal serial and an empty loading error. Odoo cases: `test_der_certificate`, `test_pem_certificate`, `test_pfx_certificate` (PKCS12 format is a gap below). |
| `_compute_is_valid` | `254-264` | `computeIsValid` | **Ported**: false without both dates or with a loading error, otherwise `start <= now <= end` inclusive. Odoo case: `test_is_valid` (an expired certificate is invalid). |
| `_search_is_valid` | `266-276` | `searchIsValidDomain` | **Ported**: only `in` is implemented (null means NotImplemented), the searched value is ignored, and the domain is PEM set, start <= now, end >= now, empty loading error. |
| `_constrains_certificate_key_compatibility` | `278-303` | `checkCertificateKeyCompatibility` | **Ported**: the certificate public key is compared in constant time with the linked private and public keys; a key loading error is returned first, then the exact incompatibility message. Returns the message instead of raising ValidationError. Odoo case: `test_keys_certificate_not_matching`. |
| `_constrains_certificate_loaded` | `305-314` | `checkCertificateLoaded` | **Ported**: content without a PEM returns the stored loading error or the password message. |
| `_get_subject_key_identifier` | `316-321` | `CertificateInfo.subjectKeyIdentifier` | **Ported**: the SKI digest, null when absent, duplicated or unreadable. |
| `_get_authority_key_identifier` | `323-328` | `CertificateInfo.authorityKeyIdentifier` | **Ported**: the AKI key identifier, null when absent, duplicated or unreadable. |
| `_get_common_name` | `330-336` | `CertificateInfo.subjectCommonName`, `issuerCommonName` | **Ported**: the first CN of the subject (or issuer) in encoding order, null when there is none. |
| `_parse_pem_certificate_bundle` | `338-372` | `parsePemCertificateBundle` | **Ported**: every certificate block is normalized; when a private key loads the certificate matching its public key is moved to the front, otherwise the original order is kept. Odoo case: `test_pem_chain_extraction`. |
| `_parse_certificate_content` | `374-391` | `parseCertificateContent` | **Ported** for the attempt order DER, PKCS12, PEM: DER is recognized when the parsed certificate's raw bytes equal the content. PKCS12 needs a caller decoder (gap below). |
| `_extract_and_filter_chain` | `393-422` | `extractAndFilterChain` | **Ported**: maps SKI to certificate, follows AKI from the leaf, stops on a missing parent or a loop, returns `[null]` without a leaf. Odoo cases: `test_pem_chain_extraction`, `test_unrelated_certificates_filtered`. |
| `create` | `424-432` | none (the planning half is `planMissingCaValues`) | **Out of scope**: ORM create. |
| `write` | `434-452` | none (the planning half is `planMissingCaValues`) | **Out of scope**: ORM write and recompute. Odoo case: `test_certificate_on_update` is an ORM test. |
| `_parse_chain_missing_ca_vals` | `454-509` | `planMissingCaValues` | **Ported** for the decisions: leaf dropped, each CA becomes `{name: "<subject> (CA)", scope: 'ca', active: False, serial, subject, content, company}`, duplicates by (serial, subject) are skipped against existing records and within the chain. The record search is the caller's. Odoo case: `test_pem_chain_extraction` (no duplicate CAs). |
| `_get_der_certificate_bytes` | `511-523` | `getDerCertificateBytes` | **Ported**: certificate DER, formatted. |
| `_get_fingerprint_bytes` | `525-540` | `getFingerprintBytes` | **Ported**: only sha1 and sha256, the exact UserError otherwise, raw digest then formatted. |
| `_get_signature_bytes` | `542-554` | `getSignatureBytes` | **Ported**: the certificate signature bytes, formatted. |
| `_get_public_key_numbers_bytes` | `556-575` | `getCertificatePublicKeyNumbersBytes` | **Ported**: linked key numbers when set, otherwise the certificate's own public key numbers. |
| `_get_public_key_bytes` | `577-608` | `getCertificatePublicKeyBytes` | **Ported**: linked key bytes when set, otherwise the certificate public key; an unloadable certificate public key is the exact UserError. |
| `_sign` | `610-629` | `certificateSigningError` | **Ported** for the guards: an invalid certificate returns its loading error or the expiry message, a missing private key returns the key message. Delegation is `signWithKey`. |
| `_get_certificate_chain` | `631-645` | `buildCertificateChain` | **Ported**: walks issuer ids from leaf to root, stopping on a missing or repeated issuer. Odoo case: `test_pem_chain_extraction` (chain ids). |

### `tools/certificate_adapter.py`

**Out of scope**: an HTTP adapter that patches urllib3/PyOpenSSL, loads the certificate and private key into an SSL context and adds CA certificates. There is no HTTP client port in this package. Odoo case: `test_adapter_load_cert_chain_uses_in_memory_record` is an SSL-context integration test.

### Views, data, security and the manifest

**Out of scope**: `views/*.xml`, `data/neutralize.sql`, `security/ir.access.csv` and `__manifest__.py` are UI, configuration and access declarations with no pure behavior. The search-view domains are ORM filters over the ported fields.

## Gaps

- **PKCS12 decoding.** Bun/Node expose no PKCS12 API. `parseCertificateContent` and `extractPrivateKeyPem` take an optional caller-supplied `Pkcs12Decoder` so the Odoo attempt order is preserved; without one, PKCS12 content does not load. Odoo cases `test_pfx_certificate`, `test_pkcs12_chain_extraction` and `test_certificate_on_update` cannot run as-is; the tests inject a fake decoder to cover the decision flow.
- **Key type names in UserError messages.** Odoo interpolates the Python class (`type(private_key)`) or its repr; the rewrite interpolates the Node `asymmetricKeyType` (for example `ec`). The decision and the rest of the message are identical.
- **Cryptography backend.** Odoo uses `cryptography`; the rewrite uses Bun's `node:crypto` (BoringSSL). Round-trip tests cover sign/verify/decrypt; ECDSA signatures are randomized and never byte-identical anyway.
- **Certificate dates.** Odoo stores naive UTC datetimes; the rewrite returns `Date` instants. Comparisons and stored values are equivalent.
- **Validation errors.** Odoo raises ValidationError from constraints; the rewrite returns the message and leaves raising to the caller.
- **Issuer company filter.** Odoo builds a company domain for a recordset; a single certificate has one company, so the rewrite compares company ids directly. The search, ordering and `active_test=False` context remain with the caller.
- **PEM parsing errors.** Odoo's `load_pem_x509_certificates` raises ValueError for malformed or missing blocks; the internal helper raises Error and the content parser treats both as an unloadable content.
- **BestAvailableEncryption.** Odoo lets `cryptography` choose; the rewrite pins PBES2 AES-256-CBC, the algorithm OpenSSL currently picks.

## Evidence

- Package tests: `packages/addon-certificate/tests/` (formatting, X.509 parsing, keys, chains, certificate fields), 74 tests passing.
- Fixtures: certificates and keys generated with OpenSSL (`tests/fixtures/*.pem`), plus Odoo's own `encrypted_private.key` (password `foobar`) and `cert.pfx` from `addons/certificate/tests/data/`.
- Odoo cases mapped above: `test_der_certificate`, `test_pem_certificate`, `test_pfx_certificate` (gap), `test_is_valid`, `test_key_loading_wrong_password`, `test_keys_certificate_not_matching`, `test_pem_chain_extraction`, `test_pkcs12_chain_extraction` (gap), `test_certificate_on_update` (gap), `test_unrelated_certificates_filtered`, `test_ec_key_generated`, `test_rsa_key_generated`, `test_ed25519_key_generated`, `test_adapter_load_cert_chain_uses_in_memory_record` (out of scope).
