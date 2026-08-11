CREATE TABLE "customer_notes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  CONSTRAINT "customer_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "customer_attachments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "storage_provider" VARCHAR(50) NOT NULL DEFAULT 'local',
  "storage_key" VARCHAR(500) NOT NULL,
  "original_name" VARCHAR(255) NOT NULL,
  "mime_type" VARCHAR(150) NOT NULL,
  "size_bytes" BIGINT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  CONSTRAINT "customer_attachments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "customer_notes_organization_id_id_key"
  ON "customer_notes"("organization_id", "id");
CREATE INDEX "customer_notes_organization_id_customer_id_deleted_at_created_at_id_idx"
  ON "customer_notes"("organization_id", "customer_id", "deleted_at", "created_at", "id");

CREATE UNIQUE INDEX "customer_attachments_storage_key_key"
  ON "customer_attachments"("storage_key");
CREATE UNIQUE INDEX "customer_attachments_organization_id_id_key"
  ON "customer_attachments"("organization_id", "id");
CREATE INDEX "customer_attachments_organization_id_customer_id_deleted_at_created_at_id_idx"
  ON "customer_attachments"("organization_id", "customer_id", "deleted_at", "created_at", "id");

ALTER TABLE "customer_notes"
  ADD CONSTRAINT "customer_notes_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_notes"
  ADD CONSTRAINT "customer_notes_organization_id_customer_id_fkey"
  FOREIGN KEY ("organization_id", "customer_id") REFERENCES "customers"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_notes"
  ADD CONSTRAINT "customer_notes_organization_id_created_by_fkey"
  FOREIGN KEY ("organization_id", "created_by") REFERENCES "users"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_notes"
  ADD CONSTRAINT "customer_notes_organization_id_updated_by_fkey"
  FOREIGN KEY ("organization_id", "updated_by") REFERENCES "users"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "customer_attachments"
  ADD CONSTRAINT "customer_attachments_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_attachments"
  ADD CONSTRAINT "customer_attachments_organization_id_customer_id_fkey"
  FOREIGN KEY ("organization_id", "customer_id") REFERENCES "customers"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_attachments"
  ADD CONSTRAINT "customer_attachments_organization_id_created_by_fkey"
  FOREIGN KEY ("organization_id", "created_by") REFERENCES "users"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_attachments"
  ADD CONSTRAINT "customer_attachments_organization_id_updated_by_fkey"
  FOREIGN KEY ("organization_id", "updated_by") REFERENCES "users"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
