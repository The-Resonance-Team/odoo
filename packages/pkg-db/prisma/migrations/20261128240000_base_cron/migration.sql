-- CreateTable
CREATE TABLE "CronJob" (
    "id" BIGSERIAL NOT NULL,
    "server_action_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "active" BOOLEAN,
    "interval_number" INTEGER NOT NULL,
    "interval_type" TEXT NOT NULL,
    "next_call" TIMESTAMP(6) NOT NULL,
    "last_call" TIMESTAMP(6),
    "priority" INTEGER,
    "failure_count" INTEGER,
    "first_failure_date" TIMESTAMP(6),
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "CronJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CronTrigger" (
    "id" BIGSERIAL NOT NULL,
    "cron_id" BIGINT NOT NULL,
    "call_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "CronTrigger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CronProgress" (
    "id" BIGSERIAL NOT NULL,
    "cron_id" BIGINT NOT NULL,
    "remaining" INTEGER,
    "done" INTEGER,
    "deactivate" BOOLEAN,
    "timed_out_counter" INTEGER,

    CONSTRAINT "CronProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CronJob_server_action_id_key" ON "CronJob"("server_action_id");

-- CreateIndex
CREATE INDEX "CronJob_user_id_idx" ON "CronJob"("user_id");

-- CreateIndex
CREATE INDEX "CronJob_next_call_idx" ON "CronJob"("next_call");

-- CreateIndex
CREATE INDEX "CronTrigger_cron_id_idx" ON "CronTrigger"("cron_id");

-- CreateIndex
CREATE INDEX "CronTrigger_call_at_idx" ON "CronTrigger"("call_at");

-- CreateIndex
CREATE INDEX "CronProgress_cron_id_idx" ON "CronProgress"("cron_id");

-- AddForeignKey
ALTER TABLE "CronJob" ADD CONSTRAINT "CronJob_server_action_id_fkey" FOREIGN KEY ("server_action_id") REFERENCES "ActionServer"("action_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CronJob" ADD CONSTRAINT "CronJob_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CronTrigger" ADD CONSTRAINT "CronTrigger_cron_id_fkey" FOREIGN KEY ("cron_id") REFERENCES "CronJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CronProgress" ADD CONSTRAINT "CronProgress_cron_id_fkey" FOREIGN KEY ("cron_id") REFERENCES "CronJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Source: odoo/addons/base/models/ir_cron.py.
ALTER TABLE "CronJob" ADD CONSTRAINT "CronJob_interval_number_check"
CHECK ("interval_number" > 0);

