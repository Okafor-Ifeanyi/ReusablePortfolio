-- AlterTable
ALTER TABLE "projects" ADD COLUMN "media_urls" TEXT[] DEFAULT ARRAY[]::TEXT[];
