-- Q2, payment_asiapay: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentAsiapay" ADD CONSTRAINT "asiapay_secure_hash_secret_ciphertext_check" CHECK (asiapay_secure_hash_secret IS NULL OR asiapay_secure_hash_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
