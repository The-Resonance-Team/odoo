-- Q2, l10n_hu_edi: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "CompanyL10nHuEdi" ADD CONSTRAINT "l10n_hu_edi_password_ciphertext_check" CHECK (l10n_hu_edi_password IS NULL OR l10n_hu_edi_password ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "CompanyL10nHuEdi" ADD CONSTRAINT "l10n_hu_edi_signature_key_ciphertext_check" CHECK (l10n_hu_edi_signature_key IS NULL OR l10n_hu_edi_signature_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "CompanyL10nHuEdi" ADD CONSTRAINT "l10n_hu_edi_replacement_key_ciphertext_check" CHECK (l10n_hu_edi_replacement_key IS NULL OR l10n_hu_edi_replacement_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
