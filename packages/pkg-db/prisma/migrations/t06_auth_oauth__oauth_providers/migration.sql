-- Slice S2, addon `auth_oauth`: oauth providers.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "AuthOauthProvider" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "auth_endpoint" TEXT NOT NULL,
    "body" JSONB NOT NULL,
    "client_id" TEXT,
    "css_class" TEXT,
    "data_endpoint" TEXT,
    "enabled" BOOLEAN,
    "icon" TEXT,
    "name" TEXT NOT NULL,
    "scope" TEXT,
    "sequence" INTEGER,
    "validation_endpoint" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AuthOauthProvider_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserAuthOauth" (
    "user_id" BIGINT NOT NULL,
    "oauth_access_token" TEXT,
    "oauth_provider_id" BIGINT,
    "oauth_uid" TEXT,

    CONSTRAINT "UserAuthOauth_pkey" PRIMARY KEY ("user_id")
);


-- CreateIndex
CREATE INDEX "UserAuthOauth_oauth_provider_id_idx" ON "UserAuthOauth"("oauth_provider_id");


-- AddForeignKey
ALTER TABLE "UserAuthOauth" ADD CONSTRAINT "UserAuthOauth_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserAuthOauth" ADD CONSTRAINT "UserAuthOauth_oauth_provider_id_fkey" FOREIGN KEY ("oauth_provider_id") REFERENCES "AuthOauthProvider"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AuthOauthProvider" ADD CONSTRAINT "AuthOauthProvider_body_object_check" CHECK (body IS NULL OR jsonb_typeof(body) = 'object');
