-- Q2, l10n_tw_edi_ecpay: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "CompanyL10nTwEdiEcpay" ADD CONSTRAINT "l10n_tw_edi_ecpay_hashkey_ciphertext_check" CHECK (l10n_tw_edi_ecpay_hashkey IS NULL OR l10n_tw_edi_ecpay_hashkey ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "CompanyL10nTwEdiEcpay" ADD CONSTRAINT "l10n_tw_edi_ecpay_hashIV_ciphertext_check" CHECK ("l10n_tw_edi_ecpay_hashIV" IS NULL OR "l10n_tw_edi_ecpay_hashIV" ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
