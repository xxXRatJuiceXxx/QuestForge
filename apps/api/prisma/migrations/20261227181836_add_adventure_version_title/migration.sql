/*
  Warnings:

  - Added the required column `title` to the `adventure_versions` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "adventure_versions"
ADD COLUMN "title" TEXT;

UPDATE "adventure_versions"
SET "title" = "snapshot" ->> 'title';

ALTER TABLE "adventure_versions"
ALTER COLUMN "title" SET NOT NULL;
