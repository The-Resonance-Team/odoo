-- Q2, certificate: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "Certificate" ADD CONSTRAINT "pkcs_password_ciphertext_check" CHECK (pkcs_password IS NULL OR pkcs_password ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "CertificateKey" ADD CONSTRAINT "password_ciphertext_check" CHECK (password IS NULL OR password ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
