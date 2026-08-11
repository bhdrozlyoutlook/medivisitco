-- AlterTable
ALTER TABLE "organizations"
ADD COLUMN "business_email" VARCHAR(320),
ADD COLUMN "phone" VARCHAR(50),
ADD COLUMN "address" VARCHAR(1000),
ADD COLUMN "time_zone" VARCHAR(100) NOT NULL DEFAULT 'Europe/Istanbul';

-- CreateTable
CREATE TABLE "audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "actor_user_id" UUID,
  "action" VARCHAR(120) NOT NULL,
  "entity_type" VARCHAR(100) NOT NULL,
  "entity_id" UUID,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_organization_id_created_at_id_idx"
ON "audit_logs"("organization_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "audit_logs_organization_id_entity_type_entity_id_created_idx"
ON "audit_logs"("organization_id", "entity_type", "entity_id", "created_at");

-- AddForeignKey
ALTER TABLE "audit_logs"
ADD CONSTRAINT "audit_logs_organization_id_fkey"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs"
ADD CONSTRAINT "audit_logs_organization_id_actor_user_id_fkey"
FOREIGN KEY ("organization_id", "actor_user_id") REFERENCES "users"("organization_id", "id")
ON DELETE RESTRICT ON UPDATE CASCADE;
