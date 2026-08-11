-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('TASK_DUE', 'TASK_OVERDUE', 'VISIT_UPCOMING', 'SYSTEM');

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "key" VARCHAR(500) NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "message" VARCHAR(1000) NOT NULL,
    "target_url" VARCHAR(500),
    "entity_type" VARCHAR(100),
    "entity_id" UUID,
    "scheduled_for" TIMESTAMPTZ(6),
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "notifications_organization_id_user_id_key_key" ON "notifications"("organization_id", "user_id", "key");

-- CreateIndex
CREATE INDEX "notifications_organization_id_user_id_read_at_created_at_id_idx" ON "notifications"("organization_id", "user_id", "read_at", "created_at", "id");

-- CreateIndex
CREATE INDEX "notifications_organization_id_user_id_scheduled_for_idx" ON "notifications"("organization_id", "user_id", "scheduled_for");

-- CreateIndex
CREATE INDEX "notifications_organization_id_entity_type_entity_id_idx" ON "notifications"("organization_id", "entity_type", "entity_id");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organization_id_user_id_fkey" FOREIGN KEY ("organization_id", "user_id") REFERENCES "users"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
