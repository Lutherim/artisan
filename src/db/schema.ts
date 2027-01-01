import {
    pgTable,
    text,
    integer,
    doublePrecision,
    serial,
    timestamp,
    boolean,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    role: text("role").notNull().default("customer"), // "customer" | "artisan"
    city: text("city").notNull(),
    suburb: text("suburb").notNull(),
    avatarUrl: text("avatar_url"),
    lastSeenAt: timestamp("last_seen_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const artisanProfiles = pgTable("artisan_profiles", {
    userId: text("user_id")
        .primaryKey()
        .references(() => users.id, { onDelete: "cascade" }),
    trade: text("trade").notNull(),
    additionalTrades: text("additional_trades"), // Comma-separated extra trades
    bio: text("bio"),
    qualifications: text("qualifications"),
    coverImageUrl: text("cover_image_url"),
    city: text("city").notNull(),
    suburb: text("suburb").notNull(),
    avgRating: doublePrecision("avg_rating").notNull().default(0),
    completedJobs: integer("completed_jobs").notNull().default(0),
    isBusiness: boolean("is_business").notNull().default(false),
    businessName: text("business_name"),
    registrationNumber: text("registration_number"),
    defaultTeamSize: integer("default_team_size").notNull().default(1),
    isVerified: boolean("is_verified").notNull().default(false),
    verifiedAt: timestamp("verified_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobs = pgTable("jobs", {
    id: serial("id").primaryKey(),
    customerId: text("customer_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    assignedArtisanId: text("assigned_artisan_id").references(() => users.id, {
        onDelete: "set null",
    }),
    trade: text("trade").notNull(),
    isSmallJob: boolean("is_small_job").notNull().default(false),
    title: text("title").notNull(),
    description: text("description").notNull(),
    budget: integer("budget"),
    city: text("city").notNull(),
    suburb: text("suburb").notNull(),
    mediaUrl: text("media_url"),
    mediaType: text("media_type"), // "image" | "video"
    additionalPeopleCount: integer("additional_people_count")
        .notNull()
        .default(0),
    crewNotes: text("crew_notes"),
    status: text("status").notNull().default("open"),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const portfolioItems = pgTable("portfolio_items", {
    id: serial("id").primaryKey(),
    artisanId: text("artisan_id")
        .notNull()
        .references(() => artisanProfiles.userId, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    beforeImageUrl: text("before_image_url"),
    afterImageUrl: text("after_image_url"),
    videoUrl: text("video_url"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reviews = pgTable("reviews", {
    id: serial("id").primaryKey(),
    jobId: integer("job_id")
        .notNull()
        .unique()
        .references(() => jobs.id, { onDelete: "cascade" }),
    artisanId: text("artisan_id")
        .notNull()
        .references(() => artisanProfiles.userId, { onDelete: "cascade" }),
    customerId: text("customer_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(), // 1 to 5
    comment: text("comment"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
});
