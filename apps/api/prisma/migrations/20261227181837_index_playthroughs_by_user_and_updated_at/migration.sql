-- CreateIndex
CREATE INDEX "playthroughs_user_id_updated_at_idx" ON "playthroughs"("user_id", "updated_at");

-- DropIndex
DROP INDEX "playthroughs_user_id_idx";
