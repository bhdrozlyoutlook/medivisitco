-- CreateEnum
CREATE TYPE "VisitOutcome" AS ENUM (
  'POSITIVE',
  'FOLLOW_UP',
  'NO_DECISION',
  'NEGATIVE',
  'NO_SHOW',
  'OTHER'
);

-- AlterTable
ALTER TABLE "visits"
ADD COLUMN "outcome" "VisitOutcome",
ADD COLUMN "result_summary" TEXT,
ADD COLUMN "next_action" VARCHAR(500),
ADD COLUMN "follow_up_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "visits_organization_id_outcome_completed_at_idx"
ON "visits"("organization_id", "outcome", "completed_at");

-- CreateIndex
CREATE INDEX "visits_organization_id_follow_up_at_idx"
ON "visits"("organization_id", "follow_up_at");
