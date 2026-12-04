ALTER TYPE "public"."application_status" ADD VALUE 'withdrawn';--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "withdrawn_at" timestamp;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "cancelled_by" text;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "completion_requested_by" text;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "completion_requested_at" timestamp;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "completion_hours" numeric(7, 2);--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "completion_amount" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "dispute_reason" text;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "payment_received_at" timestamp;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "employer_reviewed_at" timestamp;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "worker_reviewed_at" timestamp;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "reviews_announced_at" timestamp;