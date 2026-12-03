-- Slice S2, addon `payment`: payment core.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "PaymentData" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "error_traceback" TEXT,
    "errored" BOOLEAN,
    "payload" JSONB NOT NULL,
    "transaction_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PaymentData_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "allow_amount_selection" BOOLEAN,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "primary_payment_method_id" BIGINT,
    "provider_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "support_express_checkout" BOOLEAN,
    "support_manual_capture" TEXT NOT NULL,
    "support_refund" TEXT NOT NULL,
    "support_tokenization" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PaymentProvider" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "allow_express_checkout" BOOLEAN,
    "allow_tokenization" BOOLEAN,
    "auth_msg" JSONB,
    "cancel_msg" JSONB,
    "capture_manually" BOOLEAN,
    "code" TEXT NOT NULL,
    "company_id" BIGINT NOT NULL,
    "done_msg" JSONB,
    "express_checkout_form_view_id" BIGINT,
    "inline_form_view_id" BIGINT,
    "is_live" BOOLEAN,
    "is_published" BOOLEAN,
    "maximum_amount" DECIMAL,
    "minimum_amount" DECIMAL,
    "module_id" BIGINT,
    "name" JSONB NOT NULL,
    "pending_msg" JSONB,
    "pre_msg" JSONB,
    "redirect_form_view_id" BIGINT,
    "sequence" INTEGER,
    "token_inline_form_view_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PaymentProvider_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PaymentToken" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "partner_id" BIGINT NOT NULL,
    "payment_details" TEXT,
    "payment_method_id" BIGINT NOT NULL,
    "provider_id" BIGINT NOT NULL,
    "provider_ref" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PaymentToken_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PaymentTransaction" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount" DECIMAL NOT NULL,
    "company_id" BIGINT,
    "currency_id" BIGINT NOT NULL,
    "is_live" BOOLEAN,
    "is_post_processed" BOOLEAN,
    "landing_route" TEXT,
    "last_state_change" TIMESTAMPTZ(6),
    "operation" TEXT,
    "partner_address" TEXT,
    "partner_city" TEXT,
    "partner_country_id" BIGINT,
    "partner_email" TEXT,
    "partner_id" BIGINT NOT NULL,
    "partner_lang" TEXT,
    "partner_name" TEXT,
    "partner_phone" TEXT,
    "partner_state_id" BIGINT,
    "partner_zip" TEXT,
    "payment_method_id" BIGINT NOT NULL,
    "provider_id" BIGINT NOT NULL,
    "provider_reference" TEXT,
    "reference" TEXT NOT NULL,
    "source_transaction_id" BIGINT,
    "state" TEXT NOT NULL,
    "state_message" TEXT,
    "token_id" BIGINT,
    "tokenize" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PaymentTransaction_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PaymentProviderCountry" (
    "payment_id" BIGINT NOT NULL,
    "country_id" BIGINT NOT NULL,

    CONSTRAINT "PaymentProviderCountry_pkey" PRIMARY KEY ("payment_id","country_id")
);


-- CreateTable
CREATE TABLE "PaymentProviderCurrency" (
    "payment_provider_id" BIGINT NOT NULL,
    "currency_id" BIGINT NOT NULL,

    CONSTRAINT "PaymentProviderCurrency_pkey" PRIMARY KEY ("payment_provider_id","currency_id")
);


-- CreateTable
CREATE TABLE "PaymentMethodCountry" (
    "payment_method_id" BIGINT NOT NULL,
    "res_country_id" BIGINT NOT NULL,

    CONSTRAINT "PaymentMethodCountry_pkey" PRIMARY KEY ("payment_method_id","res_country_id")
);


-- CreateTable
CREATE TABLE "PaymentMethodCurrency" (
    "payment_method_id" BIGINT NOT NULL,
    "res_currency_id" BIGINT NOT NULL,

    CONSTRAINT "PaymentMethodCurrency_pkey" PRIMARY KEY ("payment_method_id","res_currency_id")
);


-- CreateTable
CREATE TABLE "CompanyPayment" (
    "company_id" BIGINT NOT NULL,
    "pay_later_label" JSONB,
    "pay_now_label" JSONB,

    CONSTRAINT "CompanyPayment_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "PaymentData_transaction_id_idx" ON "PaymentData"("transaction_id");


-- CreateIndex
CREATE INDEX "PaymentMethod_primary_payment_method_id_idx" ON "PaymentMethod"("primary_payment_method_id");


-- CreateIndex
CREATE UNIQUE INDEX "payment_method__provider_id_code_uniq" ON "PaymentMethod"("provider_id", "code");


-- CreateIndex
CREATE INDEX "PaymentProvider_company_id_idx" ON "PaymentProvider"("company_id");


-- CreateIndex
CREATE INDEX "PaymentProvider_express_checkout_form_view_id_idx" ON "PaymentProvider"("express_checkout_form_view_id");


-- CreateIndex
CREATE INDEX "PaymentProvider_inline_form_view_id_idx" ON "PaymentProvider"("inline_form_view_id");


-- CreateIndex
CREATE INDEX "PaymentProvider_module_id_idx" ON "PaymentProvider"("module_id");


-- CreateIndex
CREATE INDEX "PaymentProvider_redirect_form_view_id_idx" ON "PaymentProvider"("redirect_form_view_id");


-- CreateIndex
CREATE INDEX "PaymentProvider_token_inline_form_view_id_idx" ON "PaymentProvider"("token_inline_form_view_id");


-- CreateIndex
CREATE INDEX "PaymentToken_company_id_idx" ON "PaymentToken"("company_id");


-- CreateIndex
CREATE INDEX "PaymentToken_partner_id_idx" ON "PaymentToken"("partner_id");


-- CreateIndex
CREATE INDEX "PaymentToken_payment_method_id_idx" ON "PaymentToken"("payment_method_id");


-- CreateIndex
CREATE INDEX "PaymentToken_provider_id_idx" ON "PaymentToken"("provider_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_company_id_idx" ON "PaymentTransaction"("company_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_currency_id_idx" ON "PaymentTransaction"("currency_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_operation_idx" ON "PaymentTransaction"("operation");


-- CreateIndex
CREATE INDEX "PaymentTransaction_partner_country_id_idx" ON "PaymentTransaction"("partner_country_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_partner_id_idx" ON "PaymentTransaction"("partner_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_partner_state_id_idx" ON "PaymentTransaction"("partner_state_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_payment_method_id_idx" ON "PaymentTransaction"("payment_method_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_provider_id_idx" ON "PaymentTransaction"("provider_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_source_transaction_id_idx" ON "PaymentTransaction"("source_transaction_id");


-- CreateIndex
CREATE INDEX "PaymentTransaction_state_idx" ON "PaymentTransaction"("state");


-- CreateIndex
CREATE INDEX "PaymentTransaction_token_id_idx" ON "PaymentTransaction"("token_id");


-- CreateIndex
CREATE UNIQUE INDEX "payment_transaction__reference_uniq" ON "PaymentTransaction"("reference");


-- CreateIndex
CREATE INDEX "PaymentProviderCountry_country_id_payment_id_idx" ON "PaymentProviderCountry"("country_id", "payment_id");


-- CreateIndex
CREATE INDEX "PaymentProviderCurrency_currency_id_payment_provider_id_idx" ON "PaymentProviderCurrency"("currency_id", "payment_provider_id");


-- CreateIndex
CREATE INDEX "PaymentMethodCountry_res_country_id_payment_method_id_idx" ON "PaymentMethodCountry"("res_country_id", "payment_method_id");


-- CreateIndex
CREATE INDEX "PaymentMethodCurrency_res_currency_id_payment_method_id_idx" ON "PaymentMethodCurrency"("res_currency_id", "payment_method_id");


-- AddForeignKey
ALTER TABLE "PaymentData" ADD CONSTRAINT "PaymentData_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_primary_payment_method_id_fkey" FOREIGN KEY ("primary_payment_method_id") REFERENCES "PaymentMethod"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_express_checkout_form_view_id_fkey" FOREIGN KEY ("express_checkout_form_view_id") REFERENCES "View"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_inline_form_view_id_fkey" FOREIGN KEY ("inline_form_view_id") REFERENCES "View"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "Addon"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_redirect_form_view_id_fkey" FOREIGN KEY ("redirect_form_view_id") REFERENCES "View"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_token_inline_form_view_id_fkey" FOREIGN KEY ("token_inline_form_view_id") REFERENCES "View"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentToken" ADD CONSTRAINT "PaymentToken_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentToken" ADD CONSTRAINT "PaymentToken_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentToken" ADD CONSTRAINT "PaymentToken_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "PaymentMethod"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentToken" ADD CONSTRAINT "PaymentToken_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "PaymentProvider"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_partner_country_id_fkey" FOREIGN KEY ("partner_country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_partner_state_id_fkey" FOREIGN KEY ("partner_state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "PaymentMethod"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "PaymentProvider"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_source_transaction_id_fkey" FOREIGN KEY ("source_transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_token_id_fkey" FOREIGN KEY ("token_id") REFERENCES "PaymentToken"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderCountry" ADD CONSTRAINT "PaymentProviderCountry_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderCountry" ADD CONSTRAINT "PaymentProviderCountry_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderCurrency" ADD CONSTRAINT "PaymentProviderCurrency_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderCurrency" ADD CONSTRAINT "PaymentProviderCurrency_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentMethodCountry" ADD CONSTRAINT "PaymentMethodCountry_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "PaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentMethodCountry" ADD CONSTRAINT "PaymentMethodCountry_res_country_id_fkey" FOREIGN KEY ("res_country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentMethodCurrency" ADD CONSTRAINT "PaymentMethodCurrency_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "PaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentMethodCurrency" ADD CONSTRAINT "PaymentMethodCurrency_res_currency_id_fkey" FOREIGN KEY ("res_currency_id") REFERENCES "Currency"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyPayment" ADD CONSTRAINT "CompanyPayment_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_support_manual_capture_check" CHECK (support_manual_capture IS NULL OR support_manual_capture IN ('none', 'full_only', 'partial'));
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_support_refund_check" CHECK (support_refund IS NULL OR support_refund IN ('none', 'full_only', 'partial'));
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_auth_msg_object_check" CHECK (auth_msg IS NULL OR jsonb_typeof(auth_msg) = 'object');
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_cancel_msg_object_check" CHECK (cancel_msg IS NULL OR jsonb_typeof(cancel_msg) = 'object');
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_done_msg_object_check" CHECK (done_msg IS NULL OR jsonb_typeof(done_msg) = 'object');
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_pending_msg_object_check" CHECK (pending_msg IS NULL OR jsonb_typeof(pending_msg) = 'object');
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_pre_msg_object_check" CHECK (pre_msg IS NULL OR jsonb_typeof(pre_msg) = 'object');
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_operation_check" CHECK (operation IS NULL OR operation IN ('online_redirect', 'online_direct', 'online_token', 'validation', 'offline', 'refund'));
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_state_check" CHECK (state IS NULL OR state IN ('draft', 'pending', 'authorized', 'done', 'cancel', 'error'));
ALTER TABLE "CompanyPayment" ADD CONSTRAINT "CompanyPayment_pay_later_label_object_check" CHECK (pay_later_label IS NULL OR jsonb_typeof(pay_later_label) = 'object');
ALTER TABLE "CompanyPayment" ADD CONSTRAINT "CompanyPayment_pay_now_label_object_check" CHECK (pay_now_label IS NULL OR jsonb_typeof(pay_now_label) = 'object');
