-- Needed by the typo-tolerant search index below
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "api_usage" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"window_start" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "job" ADD COLUMN "area" text;--> statement-breakpoint
CREATE INDEX "job_search_idx" ON "job" USING gin ((coalesce("title", '') || ' ' || coalesce("short_description", '') || ' ' || coalesce("description", '') || ' ' || coalesce("required_skills"::text, '') || ' ' || coalesce("area", '')) gin_trgm_ops);--> statement-breakpoint
-- Older job posts saved 0,0 when no position was given
UPDATE "job" SET "latitude" = NULL, "longitude" = NULL WHERE "latitude" = 0 AND "longitude" = 0;--> statement-breakpoint
UPDATE "user" SET "latitude" = NULL, "longitude" = NULL WHERE "latitude" = 0 AND "longitude" = 0;
