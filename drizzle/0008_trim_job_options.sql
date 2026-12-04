ALTER TABLE "job" ALTER COLUMN "job_type" SET DATA TYPE text;--> statement-breakpoint
-- Added by hand: these two repeated the payment type
UPDATE "job" SET "job_type" = 'One-time' WHERE "job_type" IN ('Hourly', 'Fixed Price');--> statement-breakpoint
DROP TYPE "public"."job_type";--> statement-breakpoint
CREATE TYPE "public"."job_type" AS ENUM('One-time', 'Recurring', 'Project-based');--> statement-breakpoint
ALTER TABLE "job" ALTER COLUMN "job_type" SET DATA TYPE "public"."job_type" USING "job_type"::"public"."job_type";--> statement-breakpoint
ALTER TABLE "job" ALTER COLUMN "preferred_payment_method" SET DATA TYPE text;--> statement-breakpoint
-- Added by hand: the site never had a wallet of its own
UPDATE "job" SET "preferred_payment_method" = 'Digital Wallet' WHERE "preferred_payment_method" = 'Platform Wallet';--> statement-breakpoint
DROP TYPE "public"."preferred_payment_method";--> statement-breakpoint
CREATE TYPE "public"."preferred_payment_method" AS ENUM('Cash', 'Bank Transfer', 'PayPal', 'Digital Wallet');--> statement-breakpoint
ALTER TABLE "job" ALTER COLUMN "preferred_payment_method" SET DATA TYPE "public"."preferred_payment_method" USING "preferred_payment_method"::"public"."preferred_payment_method";