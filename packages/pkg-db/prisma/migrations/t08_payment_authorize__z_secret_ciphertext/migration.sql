-- Q2, payment_authorize: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentAuthorize" ADD CONSTRAINT "authorize_signature_key_ciphertext_check" CHECK (authorize_signature_key IS NULL OR authorize_signature_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentAuthorize" ADD CONSTRAINT "authorize_transaction_key_ciphertext_check" CHECK (authorize_transaction_key IS NULL OR authorize_transaction_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
