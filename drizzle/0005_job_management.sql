CREATE TABLE "job_image" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"public_id" text NOT NULL,
	"url" text NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"link" text NOT NULL,
	"read_at" timestamp,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "job" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "job_application" ADD COLUMN "auto_rejected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "job_image" ADD CONSTRAINT "job_image_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "job_image_job_id_idx" ON "job_image" USING btree ("job_id","position");--> statement-breakpoint
CREATE INDEX "job_image_public_id_idx" ON "job_image" USING btree ("public_id");--> statement-breakpoint
CREATE INDEX "notification_user_created_idx" ON "notification" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "notification_user_unread_idx" ON "notification" USING btree ("user_id") WHERE "notification"."read_at" is null;