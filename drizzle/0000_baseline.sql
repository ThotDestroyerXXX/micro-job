CREATE TYPE "public"."application_status" AS ENUM('applied', 'accepted', 'in progress', 'completed', 'cancelled', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."day" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');--> statement-breakpoint
CREATE TYPE "public"."experience_level" AS ENUM('Entry Level', 'Intermediate', 'Expert', 'Any Level');--> statement-breakpoint
CREATE TYPE "public"."job_categories" AS ENUM('Delivery & Transportation', 'Cleaning & Maintenance', 'Tutoring & Education', 'Pet Care', 'Moving & Packing', 'Data Entry & Admin', 'Handyman & Repairs', 'Cooking & Catering', 'Photography & Design', 'Other');--> statement-breakpoint
CREATE TYPE "public"."job_type" AS ENUM('One-time', 'Recurring', 'Hourly', 'Fixed Price', 'Project-based');--> statement-breakpoint
CREATE TYPE "public"."location_type" AS ENUM('remote', 'on-site', 'hybrid');--> statement-breakpoint
CREATE TYPE "public"."payment_type" AS ENUM('Hourly', 'Fixed Price', 'Commission-based');--> statement-breakpoint
CREATE TYPE "public"."preferred_payment_method" AS ENUM('Cash', 'Bank Transfer', 'PayPal', 'Digital Wallet', 'Platform Wallet');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text,
	"category" "job_categories",
	"job_type" "job_type",
	"short_description" text,
	"description" text,
	"location_type" "location_type",
	"address" text,
	"latitude" numeric(10, 6),
	"longitude" numeric(10, 6),
	"start_date" date,
	"end_date" date,
	"schedule" jsonb,
	"required_skills" jsonb,
	"experience_level" "experience_level",
	"requirements" text,
	"pay_amount" numeric(10, 2),
	"pay_type" "payment_type",
	"preferred_payment_method" "preferred_payment_method",
	"workers_needed" integer DEFAULT 1,
	"is_visible" boolean DEFAULT true,
	"expires_at" date,
	"is_active" boolean DEFAULT true,
	"image" text,
	"created_at" timestamp,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "job_application" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"user_id" text NOT NULL,
	"status" "application_status" DEFAULT 'applied',
	"applied_at" timestamp,
	"application_reason" text,
	"accepted_at" timestamp,
	"started_at" timestamp,
	"completed_at" timestamp,
	"cancelled_at" timestamp,
	"employer_rating" integer,
	"worker_rating" integer,
	"employer_review" text,
	"worker_review" text,
	"payment_confirmed" boolean DEFAULT false,
	"completion_files" jsonb,
	"created_at" timestamp,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "job_favorite" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"job_id" text NOT NULL,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "job_favorite_user_id_job_id_unique" UNIQUE("user_id","job_id")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean NOT NULL,
	"image" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	"username" text,
	"display_username" text,
	"phone_number" text,
	"phone_number_verified" boolean,
	"role" text,
	"banned" boolean,
	"ban_reason" text,
	"ban_expires" timestamp,
	"bio" text,
	"rating" numeric(3, 2),
	"location" text,
	"latitude" numeric(10, 6),
	"longitude" numeric(10, 6),
	"is_accepting_jobs" boolean,
	"skills" jsonb,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_username_unique" UNIQUE("username"),
	CONSTRAINT "user_phone_number_unique" UNIQUE("phone_number")
);
--> statement-breakpoint
CREATE TABLE "user_availability" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"day_of_week" "day" NOT NULL,
	"is_busy" boolean,
	"created_at" timestamp,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp,
	"updated_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job" ADD CONSTRAINT "job_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_application" ADD CONSTRAINT "job_application_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_application" ADD CONSTRAINT "job_application_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_favorite" ADD CONSTRAINT "job_favorite_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_favorite" ADD CONSTRAINT "job_favorite_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_availability" ADD CONSTRAINT "user_availability_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "job_favorite_user_id_idx" ON "job_favorite" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "job_favorite_job_id_idx" ON "job_favorite" USING btree ("job_id");