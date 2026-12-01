-- Q2, pos_mercado_pago: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PosPaymentMethodPosMercadoPago" ADD CONSTRAINT "mp_bearer_token_ciphertext_check" CHECK (mp_bearer_token IS NULL OR mp_bearer_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PosPaymentMethodPosMercadoPago" ADD CONSTRAINT "mp_webhook_secret_key_ciphertext_check" CHECK (mp_webhook_secret_key IS NULL OR mp_webhook_secret_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
