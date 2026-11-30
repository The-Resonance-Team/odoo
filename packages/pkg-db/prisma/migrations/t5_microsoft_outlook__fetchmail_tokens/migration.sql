-- Slice S2, addon `microsoft_outlook`: fetchmail tokens.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "FetchmailServerMicrosoftOutlook" (
    "fetchmail_server_id" BIGINT NOT NULL,
    "microsoft_outlook_access_token_expiration" INTEGER,
    "microsoft_outlook_refresh_token" TEXT,
    "microsoft_outlook_access_token" TEXT,

    CONSTRAINT "FetchmailServerMicrosoftOutlook_pkey" PRIMARY KEY ("fetchmail_server_id")
);


-- AddForeignKey
ALTER TABLE "FetchmailServerMicrosoftOutlook" ADD CONSTRAINT "FetchmailServerMicrosoftOutlook_fetchmail_server_id_fkey" FOREIGN KEY ("fetchmail_server_id") REFERENCES "FetchmailServer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

