# Store secret columns as application-encrypted ciphertext

Odoo stores recoverable provider credentials in ordinary database columns. The rewrite chooses application-layer authenticated encryption so the database stores no plaintext or key. This ADR decides the schema and envelope contract; an encryption/decryption service and deployment key lifecycle are still required before the application can use the columns.

## Decision

1. **Where:** encrypt before writing and decrypt after reading. PostgreSQL never receives a key or plaintext; do not use server-side encryption functions.
2. **Cipher:** AES-256-GCM with a fresh 96-bit nonce per value. Bind the ciphertext to `<table>.<column>` as authenticated data so copying it to another field fails.
3. **Envelope:** `enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>` in the same column. The key ID is 1–32 URL-safe characters; the unpadded body contains at least the 12-byte nonce and 16-byte tag. A new format requires a migration and widened CHECK.
4. **Column shape:** preserve Odoo column names; use `text` for text secrets and ASCII envelope bytes for the existing binary private-key column. Do not add a key-id column.
5. **Database guard:** a CHECK accepts only the versioned envelope (with the bytea equivalent for binary columns). Existing plaintext must be encrypted before a migration that adds the CHECK.
6. **Keys:** supply key material outside the database, source, fixtures, and logs. Keep one configured key set per tenant database (ADR 0007); rotate by re-encrypting rows before retiring an old key. Never log keys or decrypted values.
7. **Scope:** encrypt recoverable credentials the server must read to contact a provider, send mail, or sign a webhook. Do not encrypt one-way hashes or public identifiers. Lookup tokens that must be queried by equality remain unencrypted unless a separate indexed-digest design is selected. The exact current set is marked by `ciphertext (ADR 0009)` comments in `packages/pkg-db/prisma/models/` and guarded by the ciphertext migrations/tests.
8. **Service boundary:** the planned `packages/pkg-secrets` package owns encryption/decryption and must not depend on `pkg-db`; callers encrypt/decrypt before using database access. That package is not implemented.

## Considered options

- **Application-layer AEAD in the same column (selected):** keeps keys outside PostgreSQL and preserves the existing field location; SQL cannot search secret values.
- **Separate secret table:** makes rotation metadata explicit but adds joins and changes physical ownership.
- **Database-side encryption:** gives the database server access to keys or plaintext.
- **Deterministic encryption:** permits equality search but leaks repeated values.
- **Plaintext, as in Odoo:** simplest, but database backups expose recoverable credentials.

## Consequences

Import must encrypt values before insertion. Losing every copy of a key makes encrypted values unrecoverable. The CHECK verifies envelope shape, not that a key exists or decryption succeeds. Lookup tokens remain readable by database users until a separate indexed-verification contract is adopted.
