-- Q2, pos_viva_com: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "PosPaymentMethodPosVivaCom" ADD CONSTRAINT "viva_com_api_key_ciphertext_check" CHECK (viva_com_api_key IS NULL OR viva_com_api_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PosPaymentMethodPosVivaCom" ADD CONSTRAINT "viva_com_bearer_token_ciphertext_check" CHECK (viva_com_bearer_token IS NULL OR viva_com_bearer_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "PosPaymentMethodPosVivaCom" ADD CONSTRAINT "viva_com_client_secret_ciphertext_check" CHECK (viva_com_client_secret IS NULL OR viva_com_client_secret ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
