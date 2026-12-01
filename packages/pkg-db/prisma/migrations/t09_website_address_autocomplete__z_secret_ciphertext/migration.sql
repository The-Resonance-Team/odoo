-- Q2, website_address_autocomplete: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "WebsiteWebsiteAddressAutocomplete" ADD CONSTRAINT "google_places_api_key_ciphertext_check" CHECK (google_places_api_key IS NULL OR google_places_api_key ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
