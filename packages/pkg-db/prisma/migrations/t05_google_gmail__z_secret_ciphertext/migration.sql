-- Q2, google_gmail: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

ALTER TABLE "FetchmailServerGoogleGmail" ADD CONSTRAINT "google_gmail_access_token_ciphertext_check" CHECK (google_gmail_access_token IS NULL OR google_gmail_access_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
ALTER TABLE "FetchmailServerGoogleGmail" ADD CONSTRAINT "google_gmail_refresh_token_ciphertext_check" CHECK (google_gmail_refresh_token IS NULL OR google_gmail_refresh_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
