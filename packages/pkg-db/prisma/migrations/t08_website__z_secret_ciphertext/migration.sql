-- Q2, website: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "ViewWebsite" ADD CONSTRAINT "visibility_password_ciphertext_check" CHECK (visibility_password IS NULL OR visibility_password ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "WebsiteWebsite" ADD CONSTRAINT "google_maps_api_key_ciphertext_check" CHECK (google_maps_api_key IS NULL OR google_maps_api_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "WebsiteWebsite" ADD CONSTRAINT "plausible_shared_key_ciphertext_check" CHECK (plausible_shared_key IS NULL OR plausible_shared_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
