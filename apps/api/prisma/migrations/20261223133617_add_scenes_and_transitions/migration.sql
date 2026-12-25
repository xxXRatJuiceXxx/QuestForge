-- CreateEnum
CREATE TYPE "SceneType" AS ENUM ('START', 'SCENE', 'END');

-- CreateTable
CREATE TABLE "scenes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "adventure_id" UUID NOT NULL,
    "description" TEXT,
    "coordinate_x" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "coordinate_y" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "scene_type" "SceneType" NOT NULL,

    CONSTRAINT "scenes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "adventure_id" UUID NOT NULL,
    "source_scene_id" UUID NOT NULL,
    "target_scene_id" UUID NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "scenes_adventure_id_id_key" ON "scenes"("adventure_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "scenes_adventure_id_key" ON "scenes"("adventure_id") WHERE (scene_type = 'START');

-- CreateIndex
CREATE INDEX "transitions_source_scene_id_adventure_id_idx" ON "transitions"("source_scene_id", "adventure_id");

-- CreateIndex
CREATE INDEX "transitions_target_scene_id_adventure_id_idx" ON "transitions"("target_scene_id", "adventure_id");

-- AddForeignKey
ALTER TABLE "scenes" ADD CONSTRAINT "scenes_adventure_id_fkey" FOREIGN KEY ("adventure_id") REFERENCES "adventure"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transitions" ADD CONSTRAINT "transitions_adventure_id_source_scene_id_fkey" FOREIGN KEY ("adventure_id", "source_scene_id") REFERENCES "scenes"("adventure_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transitions" ADD CONSTRAINT "transitions_adventure_id_target_scene_id_fkey" FOREIGN KEY ("adventure_id", "target_scene_id") REFERENCES "scenes"("adventure_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prevent self-referencing transitions
ALTER TABLE "transitions"
  ADD CONSTRAINT "transitions_different_scenes_check"
    CHECK ("source_scene_id" <> "target_scene_id");
