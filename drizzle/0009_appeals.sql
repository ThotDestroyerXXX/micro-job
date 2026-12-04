CREATE TABLE "appeal" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"reason" text NOT NULL,
	"message" text,
	"submitted_at" timestamp,
	"outcome" text,
	"decided_at" timestamp,
	"decided_by" text,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "appeal_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "appeal" ADD CONSTRAINT "appeal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appeal" ADD CONSTRAINT "appeal_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appeal_user_id_idx" ON "appeal" USING btree ("user_id");