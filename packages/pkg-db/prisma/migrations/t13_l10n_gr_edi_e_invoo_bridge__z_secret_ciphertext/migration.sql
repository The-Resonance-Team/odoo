-- Q2, l10n_gr_edi_e_invoo_bridge: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "CompanyL10nGrEdiEInvooBridge" ADD CONSTRAINT "l10n_gr_edi_methodoos_api_token_ciphertext_check" CHECK (l10n_gr_edi_methodoos_api_token IS NULL OR l10n_gr_edi_methodoos_api_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
