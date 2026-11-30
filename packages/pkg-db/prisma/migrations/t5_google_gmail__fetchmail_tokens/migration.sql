-- Slice S2, addon `google_gmail`: fetchmail tokens.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "FetchmailServerGoogleGmail" (
    "fetchmail_server_id" BIGINT NOT NULL,
    "google_gmail_access_token_expiration" INTEGER,
    "google_gmail_refresh_token" TEXT,
    "google_gmail_access_token" TEXT,

    CONSTRAINT "FetchmailServerGoogleGmail_pkey" PRIMARY KEY ("fetchmail_server_id")
);


-- AddForeignKey
ALTER TABLE "FetchmailServerGoogleGmail" ADD CONSTRAINT "FetchmailServerGoogleGmail_fetchmail_server_id_fkey" FOREIGN KEY ("fetchmail_server_id") REFERENCES "FetchmailServer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

