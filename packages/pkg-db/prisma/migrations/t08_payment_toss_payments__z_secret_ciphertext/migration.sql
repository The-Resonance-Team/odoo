-- Q2, payment_toss_payments: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentTossPayments" ADD CONSTRAINT "toss_payments_secret_key_ciphertext_check" CHECK (toss_payments_secret_key IS NULL OR toss_payments_secret_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentTransactionPaymentTossPayments" ADD CONSTRAINT "toss_payments_payment_secret_ciphertext_check" CHECK (toss_payments_payment_secret IS NULL OR toss_payments_payment_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
