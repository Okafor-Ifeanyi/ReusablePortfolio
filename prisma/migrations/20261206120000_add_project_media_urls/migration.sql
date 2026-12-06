-- AlterTable
-- IF NOT EXISTS: the build also applies this file (see "db:media" in package.json),
-- so it must be safe to run more than once.
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "media_urls" TEXT[] DEFAULT ARRAY[]::TEXT[];
