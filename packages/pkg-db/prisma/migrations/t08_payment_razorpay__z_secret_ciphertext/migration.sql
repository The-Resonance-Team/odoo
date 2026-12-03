-- Q2, payment_razorpay: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PaymentProviderPaymentRazorpay" ADD CONSTRAINT "razorpay_access_token_ciphertext_check" CHECK (razorpay_access_token IS NULL OR razorpay_access_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentRazorpay" ADD CONSTRAINT "razorpay_key_secret_ciphertext_check" CHECK (razorpay_key_secret IS NULL OR razorpay_key_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentRazorpay" ADD CONSTRAINT "razorpay_refresh_token_ciphertext_check" CHECK (razorpay_refresh_token IS NULL OR razorpay_refresh_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PaymentProviderPaymentRazorpay" ADD CONSTRAINT "razorpay_webhook_secret_ciphertext_check" CHECK (razorpay_webhook_secret IS NULL OR razorpay_webhook_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
