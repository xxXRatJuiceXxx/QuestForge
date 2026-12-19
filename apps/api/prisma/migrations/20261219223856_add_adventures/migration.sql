-- CreateTable
CREATE TABLE "adventure" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "adventure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "adventure_owner_id_idx" ON "adventure"("owner_id");

-- AddForeignKey
ALTER TABLE "adventure" ADD CONSTRAINT "adventure_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
