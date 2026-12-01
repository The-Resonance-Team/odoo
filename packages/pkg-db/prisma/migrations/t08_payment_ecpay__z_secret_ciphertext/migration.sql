-- Q2, payment_ecpay: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentEcpay" ADD CONSTRAINT "ecpay_hash_iv_ciphertext_check" CHECK (ecpay_hash_iv IS NULL OR ecpay_hash_iv ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentEcpay" ADD CONSTRAINT "ecpay_hash_key_ciphertext_check" CHECK (ecpay_hash_key IS NULL OR ecpay_hash_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
