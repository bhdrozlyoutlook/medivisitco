-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('OPEN', 'COMPLETED');

-- CreateTable
CREATE TABLE "tasks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "visit_id" UUID,
  "assigned_user_id" UUID,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "status" "TaskStatus" NOT NULL DEFAULT 'OPEN',
  "due_at" TIMESTAMPTZ(6),
  "completed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  "created_by" UUID,
  "updated_by" UUID,

  CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tasks_organization_id_id_key" ON "tasks"("organization_id", "id");

-- CreateIndex
CREATE INDEX "tasks_organization_id_customer_id_status_due_at_id_idx"
ON "tasks"("organization_id", "customer_id", "status", "due_at", "id");

-- CreateIndex
CREATE INDEX "tasks_organization_id_assigned_user_id_status_due_at_id_idx"
ON "tasks"("organization_id", "assigned_user_id", "status", "due_at", "id");

-- CreateIndex
CREATE INDEX "tasks_organization_id_status_due_at_id_idx"
ON "tasks"("organization_id", "status", "due_at", "id");

-- CreateIndex
CREATE INDEX "tasks_organization_id_visit_id_idx"
ON "tasks"("organization_id", "visit_id");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_organization_id_fkey"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_organization_id_customer_id_fkey"
FOREIGN KEY ("organization_id", "customer_id") REFERENCES "customers"("organization_id", "id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_organization_id_visit_id_fkey"
FOREIGN KEY ("organization_id", "visit_id") REFERENCES "visits"("organization_id", "id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_organization_id_assigned_user_id_fkey"
FOREIGN KEY ("organization_id", "assigned_user_id") REFERENCES "users"("organization_id", "id")
ON DELETE RESTRICT ON UPDATE CASCADE;
