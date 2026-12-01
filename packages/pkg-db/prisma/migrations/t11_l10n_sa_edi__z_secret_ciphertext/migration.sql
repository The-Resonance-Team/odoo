-- Q2, l10n_sa_edi: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "AccountJournalL10nSaEdi" ADD CONSTRAINT "l10n_sa_compliance_csid_json_ciphertext_check" CHECK (l10n_sa_compliance_csid_json IS NULL OR l10n_sa_compliance_csid_json ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "AccountJournalL10nSaEdi" ADD CONSTRAINT "l10n_sa_production_csid_json_ciphertext_check" CHECK (l10n_sa_production_csid_json IS NULL OR l10n_sa_production_csid_json ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
