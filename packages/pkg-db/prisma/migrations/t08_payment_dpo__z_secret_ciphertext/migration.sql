-- Q2, payment_dpo: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentDpo" ADD CONSTRAINT "dpo_company_token_ciphertext_check" CHECK (dpo_company_token IS NULL OR dpo_company_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
