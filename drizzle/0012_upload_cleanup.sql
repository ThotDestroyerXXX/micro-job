CREATE TABLE "pending_upload" (
	"public_id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"created_at" timestamp NOT NULL,
	"last_tried_at" timestamp
);
--> statement-breakpoint
CREATE INDEX "pending_upload_created_at_idx" ON "pending_upload" USING btree ("created_at");