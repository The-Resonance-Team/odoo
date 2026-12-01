-- Q2, base: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "MailServer" ADD CONSTRAINT "smtp_pass_ciphertext_check" CHECK (smtp_pass IS NULL OR smtp_pass ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "MailServer" ADD CONSTRAINT "smtp_ssl_private_key_ciphertext_check" CHECK (smtp_ssl_private_key IS NULL OR encode(smtp_ssl_private_key, 'escape') ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
