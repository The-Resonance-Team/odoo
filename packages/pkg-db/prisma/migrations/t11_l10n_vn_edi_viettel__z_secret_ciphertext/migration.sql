-- Q2, l10n_vn_edi_viettel: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "CompanyL10nVnEdiViettel" ADD CONSTRAINT "l10n_vn_edi_password_ciphertext_check" CHECK (l10n_vn_edi_password IS NULL OR l10n_vn_edi_password ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "CompanyL10nVnEdiViettel" ADD CONSTRAINT "l10n_vn_edi_token_ciphertext_check" CHECK (l10n_vn_edi_token IS NULL OR l10n_vn_edi_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
