DROP INDEX IF EXISTS "job_favorite_user_id_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_user_id_idx" ON "job" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_expires_at_idx" ON "job" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_created_at_idx" ON "job" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_category_idx" ON "job" USING btree ("category");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_application_user_status_idx" ON "job_application" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_application_job_status_idx" ON "job_application" USING btree ("job_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" USING btree ("identifier");