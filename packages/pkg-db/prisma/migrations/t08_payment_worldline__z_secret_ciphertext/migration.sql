-- Q2, payment_worldline: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentWorldline" ADD CONSTRAINT "worldline_api_key_ciphertext_check" CHECK (worldline_api_key IS NULL OR worldline_api_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentWorldline" ADD CONSTRAINT "worldline_api_secret_ciphertext_check" CHECK (worldline_api_secret IS NULL OR worldline_api_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentWorldline" ADD CONSTRAINT "worldline_webhook_key_ciphertext_check" CHECK (worldline_webhook_key IS NULL OR worldline_webhook_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentWorldline" ADD CONSTRAINT "worldline_webhook_secret_ciphertext_check" CHECK (worldline_webhook_secret IS NULL OR worldline_webhook_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
