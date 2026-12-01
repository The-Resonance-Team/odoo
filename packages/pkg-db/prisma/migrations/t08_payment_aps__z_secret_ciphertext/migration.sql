-- Q2, payment_aps: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentAps" ADD CONSTRAINT "aps_access_code_ciphertext_check" CHECK (aps_access_code IS NULL OR aps_access_code ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentAps" ADD CONSTRAINT "aps_sha_request_ciphertext_check" CHECK (aps_sha_request IS NULL OR aps_sha_request ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentAps" ADD CONSTRAINT "aps_sha_response_ciphertext_check" CHECK (aps_sha_response IS NULL OR aps_sha_response ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
