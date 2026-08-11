CREATE INDEX "customers_organization_id_created_at_idx" ON "customers"("organization_id", "created_at");
CREATE INDEX "visits_organization_id_scheduled_at_idx" ON "visits"("organization_id", "scheduled_at");
