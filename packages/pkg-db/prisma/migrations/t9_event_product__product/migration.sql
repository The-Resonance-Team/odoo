-- Slice S8, addon `event_product`: product.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "EventEventTicketProductProduct" (
    "event_event_ticket_id" BIGINT NOT NULL,
    "product_product_id" BIGINT NOT NULL,

    CONSTRAINT "EventEventTicketProductProduct_pkey" PRIMARY KEY ("event_event_ticket_id","product_product_id")
);


-- CreateTable
CREATE TABLE "EventTypeTicketProductProduct" (
    "event_type_ticket_id" BIGINT NOT NULL,
    "product_product_id" BIGINT NOT NULL,

    CONSTRAINT "EventTypeTicketProductProduct_pkey" PRIMARY KEY ("event_type_ticket_id","product_product_id")
);


-- CreateTable
CREATE TABLE "EventEventTicketEventProduct" (
    "event_event_ticket_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "price" DECIMAL,

    CONSTRAINT "EventEventTicketEventProduct_pkey" PRIMARY KEY ("event_event_ticket_id")
);


-- CreateTable
CREATE TABLE "EventRegistrationEventProduct" (
    "event_registration_id" BIGINT NOT NULL,
    "sale_status" TEXT,

    CONSTRAINT "EventRegistrationEventProduct_pkey" PRIMARY KEY ("event_registration_id")
);


-- CreateTable
CREATE TABLE "EventTypeTicketEventProduct" (
    "event_type_ticket_id" BIGINT NOT NULL,
    "price" DECIMAL,
    "product_id" BIGINT NOT NULL,

    CONSTRAINT "EventTypeTicketEventProduct_pkey" PRIMARY KEY ("event_type_ticket_id")
);


-- CreateIndex
CREATE INDEX "EventEventTicketProductProduct_product_product_id_event_eve_idx" ON "EventEventTicketProductProduct"("product_product_id", "event_event_ticket_id");


-- CreateIndex
CREATE INDEX "EventTypeTicketProductProduct_product_product_id_event_type_idx" ON "EventTypeTicketProductProduct"("product_product_id", "event_type_ticket_id");


-- CreateIndex
CREATE INDEX "EventEventTicketEventProduct_product_id_idx" ON "EventEventTicketEventProduct"("product_id");


-- CreateIndex
CREATE INDEX "EventTypeTicketEventProduct_product_id_idx" ON "EventTypeTicketEventProduct"("product_id");


-- AddForeignKey
ALTER TABLE "EventEventTicketProductProduct" ADD CONSTRAINT "EventEventTicketProductProduct_event_event_ticket_id_fkey" FOREIGN KEY ("event_event_ticket_id") REFERENCES "EventEventTicket"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventTicketProductProduct" ADD CONSTRAINT "EventEventTicketProductProduct_product_product_id_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeTicketProductProduct" ADD CONSTRAINT "EventTypeTicketProductProduct_event_type_ticket_id_fkey" FOREIGN KEY ("event_type_ticket_id") REFERENCES "EventTypeTicket"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeTicketProductProduct" ADD CONSTRAINT "EventTypeTicketProductProduct_product_product_id_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventTicketEventProduct" ADD CONSTRAINT "EventEventTicketEventProduct_event_event_ticket_id_fkey" FOREIGN KEY ("event_event_ticket_id") REFERENCES "EventEventTicket"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventTicketEventProduct" ADD CONSTRAINT "EventEventTicketEventProduct_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationEventProduct" ADD CONSTRAINT "EventRegistrationEventProduct_event_registration_id_fkey" FOREIGN KEY ("event_registration_id") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeTicketEventProduct" ADD CONSTRAINT "EventTypeTicketEventProduct_event_type_ticket_id_fkey" FOREIGN KEY ("event_type_ticket_id") REFERENCES "EventTypeTicket"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeTicketEventProduct" ADD CONSTRAINT "EventTypeTicketEventProduct_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "EventRegistrationEventProduct" ADD CONSTRAINT "EventRegistrationEventProduct_sale_status_check" CHECK ("sale_status" IS NULL OR "sale_status" IN ('to_pay', 'sold', 'free'));
