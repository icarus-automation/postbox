-- CreateEnum
CREATE TYPE "list_order" AS ENUM ('newest', 'manual');

-- CreateEnum
CREATE TYPE "entry_status" AS ENUM ('draft', 'published', 'archived');

-- AlterEnum
ALTER TYPE "field_type" ADD VALUE 'email';
ALTER TYPE "field_type" ADD VALUE 'boolean';
ALTER TYPE "field_type" ADD VALUE 'image';

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "testimonial_order" "list_order" NOT NULL DEFAULT 'newest';

-- AlterTable
ALTER TABLE "field_definitions" ADD COLUMN     "collection_id" TEXT,
ADD COLUMN     "is_unique" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "collection" DROP NOT NULL;

-- A field belongs to a built-in set or to one collection, and never to both or neither.
-- Every field there is now has a built-in set.
ALTER TABLE "field_definitions" ADD CONSTRAINT "field_definitions_one_owner_check" CHECK (("collection" IS NULL) <> ("collection_id" IS NULL));

-- AlterTable
ALTER TABLE "media" ADD COLUMN     "height" INTEGER,
ADD COLUMN     "width" INTEGER;

-- AlterTable
ALTER TABLE "testimonials" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "collections" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" "list_order" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_entries" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "collection_id" TEXT NOT NULL,
    "status" "entry_status" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMP(3),
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collection_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_entry_values" (
    "entry_id" TEXT NOT NULL,
    "field_id" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "unique_key" TEXT,

    CONSTRAINT "collection_entry_values_pkey" PRIMARY KEY ("entry_id","field_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "collections_organization_id_key_key" ON "collections"("organization_id", "key");

-- CreateIndex
CREATE INDEX "collection_entries_organization_id_idx" ON "collection_entries"("organization_id");

-- CreateIndex
CREATE INDEX "collection_entries_collection_id_status_published_at_idx" ON "collection_entries"("collection_id", "status", "published_at");

-- CreateIndex
CREATE INDEX "collection_entries_collection_id_position_idx" ON "collection_entries"("collection_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "collection_entry_values_field_id_unique_key_key" ON "collection_entry_values"("field_id", "unique_key");

-- CreateIndex
CREATE UNIQUE INDEX "field_definitions_collection_id_key_key" ON "field_definitions"("collection_id", "key");

-- AddForeignKey
ALTER TABLE "field_definitions" ADD CONSTRAINT "field_definitions_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collections" ADD CONSTRAINT "collections_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_entries" ADD CONSTRAINT "collection_entries_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_entries" ADD CONSTRAINT "collection_entries_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_entry_values" ADD CONSTRAINT "collection_entry_values_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "collection_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_entry_values" ADD CONSTRAINT "collection_entry_values_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "field_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
