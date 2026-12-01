-- Q2, payment_paypal: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentPaypal" ADD CONSTRAINT "paypal_access_token_ciphertext_check" CHECK (paypal_access_token IS NULL OR paypal_access_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentPaypal" ADD CONSTRAINT "paypal_client_secret_ciphertext_check" CHECK (paypal_client_secret IS NULL OR paypal_client_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
