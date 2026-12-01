-- Q2, pos_qfpay: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PosPaymentMethodPosQfpay" ADD CONSTRAINT "qfpay_notification_key_ciphertext_check" CHECK (qfpay_notification_key IS NULL OR qfpay_notification_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PosPaymentMethodPosQfpay" ADD CONSTRAINT "qfpay_pos_key_ciphertext_check" CHECK (qfpay_pos_key IS NULL OR qfpay_pos_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
