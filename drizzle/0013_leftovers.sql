ALTER TABLE "job_application" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
UPDATE "job_application" SET "status" = 'accepted' WHERE "status" = 'in progress';--> statement-breakpoint
ALTER TABLE "job_application" ALTER COLUMN "status" SET DEFAULT 'applied'::text;--> statement-breakpoint
DROP TYPE "public"."application_status";--> statement-breakpoint
CREATE TYPE "public"."application_status" AS ENUM('applied', 'accepted', 'completed', 'cancelled', 'rejected', 'withdrawn');--> statement-breakpoint
ALTER TABLE "job_application" ALTER COLUMN "status" SET DEFAULT 'applied'::"public"."application_status";--> statement-breakpoint
ALTER TABLE "job_application" ALTER COLUMN "status" SET DATA TYPE "public"."application_status" USING "status"::"public"."application_status";--> statement-breakpoint
ALTER TABLE "notification" ADD COLUMN "actor_id" text;--> statement-breakpoint
ALTER TABLE "notification" ADD COLUMN "actor_name" text;--> statement-breakpoint
CREATE INDEX "notification_actor_id_idx" ON "notification" USING btree ("actor_id");--> statement-breakpoint
ALTER TABLE "job" DROP COLUMN "image";--> statement-breakpoint
ALTER TABLE "job_application" DROP COLUMN "started_at";--> statement-breakpoint
ALTER TABLE "job_application" DROP COLUMN "payment_confirmed";--> statement-breakpoint
ALTER TABLE "job_application" DROP COLUMN "completion_files";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "phone_number_verified";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "rating";