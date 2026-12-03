-- Q2, iap: secret columns hold only application-layer ciphertext (ADR 0009).
-- Envelope: enc:v1:<key id>:<base64url(nonce || ciphertext || tag)>. Plaintext rows are rejected.
-- Not NOT VALID: the stack is undeployed, so a database with plaintext secrets must be encrypted before this runs.

-- AlterColumn (VarChar(43) cannot hold an envelope)
ALTER TABLE "IapAccount" ALTER COLUMN "account_token" TYPE TEXT;

ALTER TABLE "IapAccount" ADD CONSTRAINT "account_token_ciphertext_check" CHECK (account_token IS NULL OR account_token ~ '^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$');
