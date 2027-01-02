-- CreateEnum
CREATE TYPE "testimonial_status" AS ENUM ('draft', 'published', 'archived');

-- CreateTable
CREATE TABLE "testimonials" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "affiliation" TEXT,
    "source_url" TEXT,
    "status" "testimonial_status" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "testimonials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "testimonials_organization_id_status_updated_at_idx" ON "testimonials"("organization_id", "status", "updated_at");

-- CreateIndex
CREATE INDEX "testimonials_organization_id_status_published_at_idx" ON "testimonials"("organization_id", "status", "published_at");

-- AddForeignKey
ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

