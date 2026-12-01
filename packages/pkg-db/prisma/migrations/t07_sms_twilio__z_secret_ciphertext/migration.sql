-- Q2, sms_twilio: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "CompanySmsTwilio" ADD CONSTRAINT "sms_twilio_auth_token_ciphertext_check" CHECK (sms_twilio_auth_token IS NULL OR sms_twilio_auth_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
