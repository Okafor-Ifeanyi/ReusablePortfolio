-- AlterTable
-- IF NOT EXISTS: the build also applies this file (see "db:tagline" in package.json),
-- so it must be safe to run more than once.
ALTER TABLE "heros" ADD COLUMN IF NOT EXISTS "tagline" TEXT;
