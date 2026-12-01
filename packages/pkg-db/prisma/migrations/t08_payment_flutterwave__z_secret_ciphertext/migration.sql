-- Q2, payment_flutterwave: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentFlutterwave" ADD CONSTRAINT "flutterwave_secret_key_ciphertext_check" CHECK (flutterwave_secret_key IS NULL OR flutterwave_secret_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentFlutterwave" ADD CONSTRAINT "flutterwave_webhook_secret_ciphertext_check" CHECK (flutterwave_webhook_secret IS NULL OR flutterwave_webhook_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
