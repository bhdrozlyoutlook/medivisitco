CREATE TYPE "OrganizationStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE "SignupRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "organizations"
  ADD COLUMN "status" "OrganizationStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "plan" VARCHAR(50) NOT NULL DEFAULT 'STARTER',
  ADD COLUMN "user_limit" INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN "approved_at" TIMESTAMPTZ(6),
  ADD COLUMN "approved_by" VARCHAR(255),
  ADD COLUMN "suspended_at" TIMESTAMPTZ(6);

CREATE TABLE "signup_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_name" VARCHAR(200) NOT NULL,
  "contact_name" VARCHAR(200) NOT NULL,
  "email" VARCHAR(320) NOT NULL,
  "phone" VARCHAR(50),
  "sector" VARCHAR(100),
  "estimated_user_count" INTEGER,
  "message" TEXT,
  "status" "SignupRequestStatus" NOT NULL DEFAULT 'PENDING',
  "admin_note" TEXT,
  "reviewed_at" TIMESTAMPTZ(6),
  "reviewed_by" VARCHAR(255),
  "organization_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "signup_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "platform_audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "actor" VARCHAR(255) NOT NULL,
  "action" VARCHAR(120) NOT NULL,
  "target_type" VARCHAR(100) NOT NULL,
  "target_id" UUID NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "platform_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "signup_requests_organization_id_key" ON "signup_requests"("organization_id");
CREATE INDEX "signup_requests_status_id_idx" ON "signup_requests"("status", "id");
CREATE INDEX "signup_requests_email_status_idx" ON "signup_requests"("email", "status");
CREATE INDEX "platform_audit_logs_created_at_idx" ON "platform_audit_logs"("created_at");
CREATE INDEX "platform_audit_logs_target_type_target_id_created_at_idx" ON "platform_audit_logs"("target_type", "target_id", "created_at");

ALTER TABLE "signup_requests"
  ADD CONSTRAINT "signup_requests_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
