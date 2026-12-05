import {
  pgTable,
  text,
  timestamp,
  boolean,
  decimal,
  pgEnum,
  jsonb,
  date,
  integer,
  time,
  unique,
  index,
  bigint,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql, type SQLWrapper } from "drizzle-orm";
import {
  AdminAction,
  AppealOutcome,
  APPLICATION_STATUSES,
  CancelledBy,
  DAYS,
  EXPERIENCE_LEVELS,
  JOB_CATEGORIES,
  JOB_TYPES,
  LOCATION_TYPES,
  NotificationType,
  Party,
  PAYMENT_METHODS,
  PAYMENT_TYPES,
  ReportReason,
  ReportStatus,
  ReportTarget,
} from "./enums";

export const dayEnum = pgEnum("day", DAYS);

export const jobType = pgEnum("job_type", JOB_TYPES);

export const locationType = pgEnum("location_type", LOCATION_TYPES);

export const experienceLevel = pgEnum("experience_level", EXPERIENCE_LEVELS);

export const paymentType = pgEnum("payment_type", PAYMENT_TYPES);

export const preferredPaymentMethod = pgEnum(
  "preferred_payment_method",
  PAYMENT_METHODS
);

export const jobCategories = pgEnum("job_categories", JOB_CATEGORIES);

export const applicationStatus = pgEnum(
  "application_status",
  APPLICATION_STATUSES
);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified")
    .$defaultFn(() => false)
    .notNull(),
  image: text("image"),
  createdAt: timestamp("created_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  username: text("username").unique(),
  displayUsername: text("display_username"),
  /** Optional and unverified, so two people may enter the same one */
  phoneNumber: text("phone_number"),
  phoneNumberVerified: boolean("phone_number_verified"),
  role: text("role"),
  banned: boolean("banned"),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  bio: text("bio"),
  rating: decimal("rating", { precision: 3, scale: 2 }),
  location: text("location"),
  latitude: decimal("latitude", { precision: 10, scale: 6 }),
  longitude: decimal("longitude", { precision: 10, scale: 6 }),
  isAcceptingJobs: boolean("is_accepting_jobs").$defaultFn(() => true),
  skills: jsonb("skills").$type<{ name: string; years: number }[]>(),
  /**
   * The account was closed by its owner. The row stays, without anything
   * personal, so that other people keep their shared history.
   */
  deletedAt: timestamp("deleted_at"),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (table) => [index("session_user_id_idx").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)]
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
    updatedAt: timestamp("updated_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
);

/** Counters for our own limits on outside services. */
export const apiUsage = pgTable("api_usage", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: bigint("window_start", { mode: "number" }).notNull(),
});

// Used by Better Auth to count requests; the export name must stay `rateLimit`
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const user_availability = pgTable(
  "user_availability",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day_of_week: dayEnum("day_of_week").notNull(),
    isBusy: boolean("is_busy").$defaultFn(() => true),
    createdAt: timestamp("created_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
    updatedAt: timestamp("updated_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
  },
  (table) => [unique().on(table.userId, table.day_of_week)]
);

/**
 * Everything the keyword search reads. The index below and the search query
 * must use exactly this expression.
 */
export function jobSearchDocument(columns: {
  title: SQLWrapper;
  short_description: SQLWrapper;
  description: SQLWrapper;
  required_skills: SQLWrapper;
  area: SQLWrapper;
}) {
  return sql`(coalesce(${columns.title}, '') || ' ' || coalesce(${columns.short_description}, '') || ' ' || coalesce(${columns.description}, '') || ' ' || coalesce(${columns.required_skills}::text, '') || ' ' || coalesce(${columns.area}, ''))`;
}

export const job = pgTable(
  "job",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title"),
    category: jobCategories("category"),
    job_type: jobType("job_type"),
    short_description: text("short_description"),
    description: text("description"),
    location_type: locationType("location_type"),
    address: text("address"),
    /** Neighbourhood and city: the only location text the public sees */
    area: text("area"),
    latitude: decimal("latitude", { precision: 10, scale: 6 }),
    longitude: decimal("longitude", { precision: 10, scale: 6 }),
    start_date: date("start_date"),
    end_date: date("end_date"),
    schedule: jsonb("schedule").$type<
      {
        day: (typeof dayEnum.enumValues)[number];
        startTime: typeof time & { precision: 4 };
        endTime: typeof time & { precision: 4 };
      }[]
    >(),
    required_skills: jsonb("required_skills").$type<string[]>(),
    experience_level: experienceLevel("experience_level"),
    requirements: text("requirements"),
    pay_amount: decimal("pay_amount", { precision: 10, scale: 2 }),
    pay_type: paymentType("pay_type"),
    preferred_payment_method: preferredPaymentMethod(
      "preferred_payment_method"
    ),
    workers_needed: integer("workers_needed").default(1),
    is_visible: boolean("is_visible").default(true),
    expires_at: date("expires_at"),
    is_active: boolean("is_active").default(true),
    /** Not used any more: photos are in `job_image` */
    image: text("image"),
    /** Deleted jobs are hidden from everyone, but kept */
    deleted_at: timestamp("deleted_at"),
    /** Set while a moderator keeps the job from the public */
    hidden_at: timestamp("hidden_at"),
    hidden_reason: text("hidden_reason"),

    createdAt: timestamp("created_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
    updatedAt: timestamp("updated_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
  },
  (table) => [
    index("job_user_id_idx").on(table.userId),
    index("job_expires_at_idx").on(table.expires_at),
    index("job_created_at_idx").on(table.createdAt),
    index("job_category_idx").on(table.category),
    index("job_search_idx").using(
      "gin",
      sql`${jobSearchDocument(table)} gin_trgm_ops`
    ),
  ]
);

export const job_application = pgTable(
  "job_application",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: applicationStatus("status").default("applied"),
    /** Rejected only because the job filled up, so it can come back */
    auto_rejected: boolean("auto_rejected").default(false).notNull(),
    applied_at: timestamp("applied_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
    application_reason: text("application_reason"),
    accepted_at: timestamp("accepted_at"),
    /** Not used: whether work has started follows from the job's dates */
    started_at: timestamp("started_at"),
    rejected_at: timestamp("rejected_at"),
    withdrawn_at: timestamp("withdrawn_at"),
    cancelled_at: timestamp("cancelled_at"),
    cancelled_by: text("cancelled_by").$type<CancelledBy>(),
    cancel_reason: text("cancel_reason"),
    /** One side says the work is done and waits for the other */
    completion_requested_by: text("completion_requested_by").$type<Party>(),
    completion_requested_at: timestamp("completion_requested_at"),
    completion_hours: decimal("completion_hours", { precision: 7, scale: 2 }),
    completion_amount: decimal("completion_amount", {
      precision: 10,
      scale: 2,
    }),
    /** Why the last request was turned down */
    dispute_reason: text("dispute_reason"),
    completed_at: timestamp("completed_at"),
    /** The worker's own note that the money arrived */
    payment_received_at: timestamp("payment_received_at"),
    /** Given BY the employer, about the worker */
    employer_rating: integer("employer_rating"),
    employer_review: text("employer_review"),
    employer_reviewed_at: timestamp("employer_reviewed_at"),
    /** A moderator removed this review. It cannot be written again */
    employer_review_removed_at: timestamp("employer_review_removed_at"),
    /** Given BY the worker, about the employer */
    worker_rating: integer("worker_rating"),
    worker_review: text("worker_review"),
    worker_reviewed_at: timestamp("worker_reviewed_at"),
    worker_review_removed_at: timestamp("worker_review_removed_at"),
    /** Set once the people concerned were told the reviews can be read */
    reviews_announced_at: timestamp("reviews_announced_at"),
    /** Not used */
    payment_confirmed: boolean("payment_confirmed").default(false),
    /** Not used */
    completion_files: jsonb("completion_files").$type<string[]>(),
    created_at: timestamp("created_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
    updated_at: timestamp("updated_at").$defaultFn(
      () => /* @__PURE__ */ new Date()
    ),
  },
  (table) => [
    unique().on(table.jobId, table.userId),
    index("job_application_user_status_idx").on(table.userId, table.status),
    index("job_application_job_status_idx").on(table.jobId, table.status),
  ]
);

export const job_image = pgTable(
  "job_image",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    /** The name Cloudinary knows the file by, needed to delete it */
    publicId: text("public_id").notNull(),
    url: text("url").notNull(),
    /** 0 is the cover */
    position: integer("position").notNull(),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    index("job_image_job_id_idx").on(table.jobId, table.position),
    index("job_image_public_id_idx").on(table.publicId),
  ]
);

export const notification = pgTable(
  "notification",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").$type<NotificationType>().notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    /** A page of this site */
    link: text("link").notNull(),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    index("notification_user_created_idx").on(table.userId, table.createdAt),
    index("notification_user_unread_idx")
      .on(table.userId)
      .where(sql`${table.readAt} is null`),
  ]
);

export const job_favorite = pgTable(
  "job_favorite",
  {
    id: text("id").primaryKey(),

    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    jobId: text("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    unique().on(table.userId, table.jobId),
    index("job_favorite_job_id_idx").on(table.jobId),
  ]
);

/** The chat between the two sides of an application. */
export const message = pgTable(
  "message",
  {
    id: text("id").primaryKey(),
    applicationId: text("application_id")
      .notNull()
      .references(() => job_application.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    /** A photo sent with it, stored privately at Cloudinary */
    photoPublicId: text("photo_public_id"),
    photoVersion: bigint("photo_version", { mode: "number" }),
    editedAt: timestamp("edited_at"),
    /** Deleted for the two sides; kept for a moderator looking into a report */
    deletedAt: timestamp("deleted_at"),
    /** What the text said before each edit */
    revisions:
      jsonb("revisions").$type<{ body: string; replacedAt: string }[]>(),
    /** When the other side saw it */
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    index("message_application_created_idx").on(
      table.applicationId,
      table.createdAt
    ),
    index("message_unread_idx")
      .on(table.applicationId, table.senderId)
      .where(sql`${table.readAt} is null`),
  ]
);

export const report = pgTable(
  "report",
  {
    id: text("id").primaryKey(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    targetType: text("target_type").$type<ReportTarget>().notNull(),
    /** The id of the reported job, user or message */
    targetId: text("target_id").notNull(),
    /** Who is responsible for what was reported */
    reportedUserId: text("reported_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: text("reason").$type<ReportReason>().notNull(),
    details: text("details").notNull(),
    status: text("status").$type<ReportStatus>().notNull().default("open"),
    resolution: text("resolution"),
    resolvedBy: text("resolved_by").references(() => user.id, {
      onDelete: "set null",
    }),
    resolvedAt: timestamp("resolved_at"),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    index("report_status_created_idx").on(table.status, table.createdAt),
    index("report_target_idx").on(table.targetType, table.targetId),
  ]
);

/**
 * One chance per suspension to ask for it to be lifted. The link in the
 * suspension email is the only way in; only a hash of its token is kept.
 */
export const appeal = pgTable(
  "appeal",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    /** Why the account was suspended */
    reason: text("reason").notNull(),
    /** What the suspended person wrote, if they did */
    message: text("message"),
    submittedAt: timestamp("submitted_at"),
    /** Set when a moderator decides, or the suspension ends another way */
    outcome: text("outcome").$type<AppealOutcome>(),
    decidedAt: timestamp("decided_at"),
    decidedBy: text("decided_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [index("appeal_user_id_idx").on(table.userId)]
);

/** One member keeping another away. The blocked one is never told. */
export const block = pgTable(
  "block",
  {
    blockerId: text("blocker_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedId: text("blocked_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index("block_blocked_id_idx").on(table.blockedId),
  ]
);

/** Which emails someone wants. No row means all of them. */
export const notification_preference = pgTable("notification_preference", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  applications: boolean("applications").default(true).notNull(),
  work: boolean("work").default(true).notNull(),
  reviews: boolean("reviews").default(true).notNull(),
  reminders: boolean("reminders").default(true).notNull(),
  moderation: boolean("moderation").default(true).notNull(),
});

/** Reminders already sent, so that the daily job sends each only once. */
export const sent_reminder = pgTable("sent_reminder", {
  key: text("key").primaryKey(),
  createdAt: timestamp("created_at")
    .$defaultFn(() => new Date())
    .notNull(),
});

/**
 * Files someone was allowed to upload. A day later the daily job deletes those
 * that nothing shows, such as the photos of a form that was never sent.
 */
export const pending_upload = pgTable(
  "pending_upload",
  {
    publicId: text("public_id").primaryKey(),
    userId: text("user_id"),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
    /** Set when deleting failed, so that others get a turn first */
    lastTriedAt: timestamp("last_tried_at"),
  },
  (table) => [index("pending_upload_created_at_idx").on(table.createdAt)]
);

/** What moderators did, kept as a log. */
export const admin_action = pgTable(
  "admin_action",
  {
    id: text("id").primaryKey(),
    adminId: text("admin_id").references(() => user.id, {
      onDelete: "set null",
    }),
    action: text("action").$type<AdminAction>().notNull(),
    /** The job, user, application or report acted on */
    targetId: text("target_id").notNull(),
    /** What it was about, readable even if the target is gone */
    summary: text("summary").notNull(),
    note: text("note").notNull(),
    createdAt: timestamp("created_at")
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [index("admin_action_created_idx").on(table.createdAt)]
);
