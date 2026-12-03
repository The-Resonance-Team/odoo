-- Q2, l10n_eg_edi_pos: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PosConfigL10nEgEdiPos" ADD CONSTRAINT "l10n_eg_edi_pos_access_token_ciphertext_check" CHECK (l10n_eg_edi_pos_access_token IS NULL OR l10n_eg_edi_pos_access_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PosConfigL10nEgEdiPos" ADD CONSTRAINT "l10n_eg_edi_pos_client_secret_ciphertext_check" CHECK (l10n_eg_edi_pos_client_secret IS NULL OR l10n_eg_edi_pos_client_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
