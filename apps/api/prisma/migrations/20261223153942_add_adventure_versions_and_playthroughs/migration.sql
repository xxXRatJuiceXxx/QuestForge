-- CreateEnum
CREATE TYPE "PlaythroughStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- AlterTable
ALTER TABLE "adventure" ADD COLUMN     "draft_revision" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "adventure_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "adventure_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "draft_revision" INTEGER NOT NULL,

    CONSTRAINT "adventure_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "playthroughs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "adventure_version_id" UUID NOT NULL,
    "current_scene_id" UUID NOT NULL,
    "status" "PlaythroughStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "playthroughs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "adventure_versions_adventure_id_draft_revision_key" ON "adventure_versions"("adventure_id", "draft_revision");

-- CreateIndex
CREATE UNIQUE INDEX "adventure_versions_adventure_id_version_key" ON "adventure_versions"("adventure_id", "version");

-- CreateIndex
CREATE INDEX "playthroughs_user_id_idx" ON "playthroughs"("user_id");

-- CreateIndex
CREATE INDEX "playthroughs_adventure_version_id_idx" ON "playthroughs"("adventure_version_id");

-- AddForeignKey
ALTER TABLE "transitions" ADD CONSTRAINT "transitions_adventure_id_fkey" FOREIGN KEY ("adventure_id") REFERENCES "adventure"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adventure_versions" ADD CONSTRAINT "adventure_versions_adventure_id_fkey" FOREIGN KEY ("adventure_id") REFERENCES "adventure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playthroughs" ADD CONSTRAINT "playthroughs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playthroughs" ADD CONSTRAINT "playthroughs_adventure_version_id_fkey" FOREIGN KEY ("adventure_version_id") REFERENCES "adventure_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Adventure draft revision must be non-negative
ALTER TABLE "adventure"
  ADD CONSTRAINT "adventure_draft_revision_check"
    CHECK ("draft_revision" >= 0);

-- Published version must be positive
ALTER TABLE "adventure_versions"
  ADD CONSTRAINT "adventure_versions_version_check"
    CHECK ("version" > 0);

-- Published draft revision must be non-negative
ALTER TABLE "adventure_versions"
  ADD CONSTRAINT "adventure_versions_draft_revision_check"
    CHECK ("draft_revision" >= 0);

-- Playthrough revision must be non-negative
ALTER TABLE "playthroughs"
  ADD CONSTRAINT "playthroughs_revision_check"
    CHECK ("revision" >= 0);

-- Completion date must match playthrough status
ALTER TABLE "playthroughs"
  ADD CONSTRAINT "playthroughs_completion_status_check"
    CHECK (
      ("status" = 'IN_PROGRESS' AND "completed_at" IS NULL)
        OR
      ("status" = 'COMPLETED' AND "completed_at" IS NOT NULL)
      );

-- Completion cannot precede the start
ALTER TABLE "playthroughs"
  ADD CONSTRAINT "playthroughs_completion_date_check"
    CHECK (
      "completed_at" IS NULL OR "completed_at" >= "started_at"
      );
