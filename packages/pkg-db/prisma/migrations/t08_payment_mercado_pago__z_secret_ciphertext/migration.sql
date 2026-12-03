-- Q2, payment_mercado_pago: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentMercadoPago" ADD CONSTRAINT "mercado_pago_access_token_ciphertext_check" CHECK (mercado_pago_access_token IS NULL OR mercado_pago_access_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentMercadoPago" ADD CONSTRAINT "mercado_pago_refresh_token_ciphertext_check" CHECK (mercado_pago_refresh_token IS NULL OR mercado_pago_refresh_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
