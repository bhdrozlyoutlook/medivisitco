CREATE TABLE "customer_contacts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "title" VARCHAR(150),
  "department" VARCHAR(150),
  "email" VARCHAR(320),
  "phone" VARCHAR(50),
  "notes" TEXT,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  CONSTRAINT "customer_contacts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "customer_contacts_organization_id_id_key"
  ON "customer_contacts"("organization_id", "id");
CREATE UNIQUE INDEX "customer_contacts_one_active_primary_key"
  ON "customer_contacts"("organization_id", "customer_id")
  WHERE "is_primary" = true AND "deleted_at" IS NULL;
CREATE INDEX "customer_contacts_organization_id_customer_id_deleted_at_name_id_idx"
  ON "customer_contacts"("organization_id", "customer_id", "deleted_at", "name", "id");
CREATE INDEX "customer_contacts_organization_id_customer_id_is_primary_deleted_at_idx"
  ON "customer_contacts"("organization_id", "customer_id", "is_primary", "deleted_at");

ALTER TABLE "customer_contacts"
  ADD CONSTRAINT "customer_contacts_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_contacts"
  ADD CONSTRAINT "customer_contacts_organization_id_customer_id_fkey"
  FOREIGN KEY ("organization_id", "customer_id") REFERENCES "customers"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_contacts"
  ADD CONSTRAINT "customer_contacts_organization_id_created_by_fkey"
  FOREIGN KEY ("organization_id", "created_by") REFERENCES "users"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_contacts"
  ADD CONSTRAINT "customer_contacts_organization_id_updated_by_fkey"
  FOREIGN KEY ("organization_id", "updated_by") REFERENCES "users"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
