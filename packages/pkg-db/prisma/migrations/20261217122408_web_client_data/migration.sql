-- CreateIndex
CREATE INDEX "CurrencyRate_currency_id_effective_date_idx" ON "CurrencyRate"("currency_id", "effective_date");

-- CreateIndex
CREATE INDEX "ir_ui_menu__active_sequence_id_idx" ON "Menu"("sequence", "id") WHERE (active IS TRUE);
