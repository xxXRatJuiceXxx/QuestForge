/*
  Warnings:

  - You are about to drop the column `refresh_token_hash` on the `sessions` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[family_id]` on the table `sessions` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `family_id` to the `sessions` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "sessions" DROP COLUMN "refresh_token_hash",
ADD COLUMN     "family_id" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "refresh_token" (
    "refreshTokenHash" TEXT NOT NULL,
    "sessionId" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "claims" JSONB,

    CONSTRAINT "refresh_token_pkey" PRIMARY KEY ("refreshTokenHash")
);

-- CreateIndex
CREATE UNIQUE INDEX "sessions_family_id_key" ON "sessions"("family_id");

-- AddForeignKey
ALTER TABLE "refresh_token" ADD CONSTRAINT "refresh_token_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
