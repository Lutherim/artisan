"use server";

import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/db";
import { jobs, users, artisanProfiles, reviews } from "@/db/schema";
import { eq, and, or, ne, desc, isNull, ilike, avg, count } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { sendNotificationEmail } from "@/lib/email";
import { ALLOWED_TRADES, isSmallJobTrade } from "@/lib/trades";

interface DirectOfferInput {
    idToken: string;
    artisanId: string;
    trade: string;
    title: string;
    description: string;
    budget: number;
    city: string;
    suburb: string;
    mediaUrl?: string | null;
    mediaType?: "image" | "video" | null;
    isSmallJob?: boolean;
}

interface PublicJobInput {
    idToken: string;
    trade: string;
    title: string;
    description: string;
    budget: number;
    city: string;
    suburb: string;
    mediaUrl?: string | null;
    mediaType?: "image" | "video" | null;
    isSmallJob?: boolean;
}

export interface CrewArrivalInput {
    additionalPeopleCount?: number;
    crewNotes?: string;
}

type JobId = typeof jobs.$inferSelect.id;

function normalizeCrewInput(crew?: CrewArrivalInput) {
    const rawCount = Number(crew?.additionalPeopleCount ?? 0);
    const additionalPeopleCount = Number.isFinite(rawCount)
        ? Math.min(Math.max(Math.floor(rawCount), 0), 20)
        : 0;
    const crewNotes =
        typeof crew?.crewNotes === "string" && crew.crewNotes.trim().length > 0
            ? crew.crewNotes.trim().slice(0, 300)
            : null;
    const totalPeople = 1 + additionalPeopleCount;
    const crewEmailText =
        additionalPeopleCount === 0
            ? "They confirmed they are coming solo (1 person total)."
            : `They confirmed they are coming with ${additionalPeopleCount} additional ${
                  additionalPeopleCount === 1 ? "person" : "people"
              } (${totalPeople} people total).${
                  crewNotes ? ` Note: "${crewNotes}".` : ""
              }`;

    return { additionalPeopleCount, crewNotes, totalPeople, crewEmailText };
}

function validateMediaUrl(mediaUrl?: string | null) {
    if (!mediaUrl) return;
    let parsed: URL;
    try {
        parsed = new URL(mediaUrl);
    } catch {
        throw new Error("The uploaded media URL is invalid.");
    }
    if (
        parsed.protocol !== "https:" ||
        parsed.hostname !== "res.cloudinary.com"
    ) {
        throw new Error(
            "Job media must come from the approved upload service.",
        );
    }
}

async function recalculateArtisanStats(artisanId: string) {
    const [ratingRows, completedRows] = await Promise.all([
        db
            .select({
                average: avg(reviews.rating),
                totalReviews: count(reviews.id),
            })
            .from(reviews)
            .where(eq(reviews.artisanId, artisanId)),
        db
            .select({
                totalCompleted: count(jobs.id),
            })
            .from(jobs)
            .where(
                and(
                    eq(jobs.assignedArtisanId, artisanId),
                    eq(jobs.status, "completed"),
                ),
            ),
    ]);

    const parsedAvg = Number(ratingRows[0]?.average ?? 0);
    const avgRating = Number.isFinite(parsedAvg)
        ? Math.round(parsedAvg * 10) / 10
        : 0;
    const totalReviews = Number(ratingRows[0]?.totalReviews ?? 0);
    const completedJobs = Number(completedRows[0]?.totalCompleted ?? 0);

    await db
        .update(artisanProfiles)
        .set({
            avgRating,
            completedJobs,
            updatedAt: new Date(),
        })
        .where(eq(artisanProfiles.userId, artisanId));

    return { avgRating, totalReviews, completedJobs };
}

export async function getUserRole(idToken: string) {
    const decoded = await adminAuth.verifyIdToken(idToken);

    const [artisan, userRecord] = await Promise.all([
        db
            .select({
                userId: artisanProfiles.userId,
                isBusiness: artisanProfiles.isBusiness,
                businessName: artisanProfiles.businessName,
                defaultTeamSize: artisanProfiles.defaultTeamSize,
            })
            .from(artisanProfiles)
            .where(eq(artisanProfiles.userId, decoded.uid))
            .limit(1),
        db
            .select({
                name: users.name,
                city: users.city,
                suburb: users.suburb,
                avatarUrl: users.avatarUrl,
            })
            .from(users)
            .where(eq(users.id, decoded.uid))
            .limit(1),
    ]);

    return {
        uid: decoded.uid,
        isArtisan: artisan.length > 0,
        isBusiness: artisan[0]?.isBusiness ?? false,
        businessName: artisan[0]?.businessName || null,
        defaultTeamSize: artisan[0]?.defaultTeamSize ?? 1,
        name: userRecord[0]?.name || null,
        city: userRecord[0]?.city || null,
        suburb: userRecord[0]?.suburb || null,
        avatarUrl: userRecord[0]?.avatarUrl || null,
    };
}

export async function sendDirectOffer(input: DirectOfferInput) {
    const decoded = await adminAuth.verifyIdToken(input.idToken);
    const customerId = decoded.uid;

    // Hard guard: an artisan can never employ themselves
    if (customerId === input.artisanId) {
        throw new Error(
            "You cannot employ yourself or send an offer to your own profile.",
        );
    }
    if (!input.title.trim() || input.title.trim().length > 120) {
        throw new Error("Enter a job title between 1 and 120 characters.");
    }
    if (!input.description.trim() && !input.mediaUrl) {
        throw new Error("Please write a description or upload a photo/video.");
    }
    if (input.description.trim().length > 5000) {
        throw new Error(
            "Please keep the job description under 5,000 characters.",
        );
    }
    if (!input.city.trim() || !input.suburb.trim()) {
        throw new Error("Please provide the job city and suburb.");
    }
    if (!ALLOWED_TRADES.has(input.trade)) {
        throw new Error("Please choose a valid service category.");
    }
    if (
        !Number.isFinite(input.budget) ||
        input.budget < 0 ||
        input.budget > 100_000_000
    ) {
        throw new Error("Please enter a valid budget amount.");
    }
    validateMediaUrl(input.mediaUrl);

    const [customer, senderIsArtisan, artisanProfile] = await Promise.all([
        db
            .select({ role: users.role })
            .from(users)
            .where(eq(users.id, customerId))
            .limit(1),
        db
            .select({ userId: artisanProfiles.userId })
            .from(artisanProfiles)
            .where(eq(artisanProfiles.userId, customerId))
            .limit(1),
        db
            .select({
                userId: artisanProfiles.userId,
                trade: artisanProfiles.trade,
            })
            .from(artisanProfiles)
            .where(eq(artisanProfiles.userId, input.artisanId))
            .limit(1),
    ]);

    if (
        !customer[0] ||
        customer[0].role !== "customer" ||
        senderIsArtisan.length > 0
    ) {
        throw new Error(
            "Only customer accounts can send direct job offers. Artisans and businesses cannot employ themselves.",
        );
    }
    if (!artisanProfile[0]) {
        throw new Error("This artisan profile is no longer available.");
    }

    const chosenTrade = input.trade || artisanProfile[0].trade;
    const isSmallJob = input.isSmallJob ?? isSmallJobTrade(chosenTrade);

    await db.insert(jobs).values({
        customerId,
        assignedArtisanId: input.artisanId,
        trade: chosenTrade,
        isSmallJob,
        title: input.title.trim(),
        description: input.description.trim() || "See attached photo/video.",
        budget: Math.floor(input.budget),
        city: input.city.trim(),
        suburb: input.suburb.trim(),
        mediaUrl: input.mediaUrl || null,
        mediaType: input.mediaType || null,
        status: "pending",
    });

    const artisan = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, input.artisanId))
        .limit(1);

    if (artisan[0]?.email) {
        await sendNotificationEmail({
            to: artisan[0].email,
            subject: `New Direct Offer: ${input.title.trim()}`,
            heading: `Hi ${artisan[0].name}, you have a new job offer!`,
            body: `A customer in ${input.suburb}, ${input.city} sent you a direct offer for "${input.title.trim()}" (Budget: R${input.budget}). Open My Jobs to accept or decline.`,
            ctaLabel: "View Offer in My Jobs",
        });
    }

    return { success: true };
}

export async function createPublicJob(input: PublicJobInput) {
    const decoded = await adminAuth.verifyIdToken(input.idToken);
    const customerId = decoded.uid;

    if (!ALLOWED_TRADES.has(input.trade)) {
        throw new Error("Please choose a valid service category.");
    }
    if (!input.title.trim() || input.title.trim().length > 120) {
        throw new Error("Enter a job title between 1 and 120 characters.");
    }
    if (!input.description.trim() && !input.mediaUrl) {
        throw new Error("Please write a description or upload a photo/video.");
    }
    if (input.description.trim().length > 5000) {
        throw new Error(
            "Please keep the job description under 5,000 characters.",
        );
    }
    if (!input.city.trim() || !input.suburb.trim()) {
        throw new Error("Please provide the job city and suburb.");
    }
    if (
        !Number.isFinite(input.budget) ||
        input.budget < 0 ||
        input.budget > 100_000_000
    ) {
        throw new Error("Please enter a valid budget amount.");
    }
    validateMediaUrl(input.mediaUrl);

    const [customer, senderIsArtisan] = await Promise.all([
        db
            .select({ role: users.role })
            .from(users)
            .where(eq(users.id, customerId))
            .limit(1),
        db
            .select({ userId: artisanProfiles.userId })
            .from(artisanProfiles)
            .where(eq(artisanProfiles.userId, customerId))
            .limit(1),
    ]);

    if (
        !customer[0] ||
        customer[0].role !== "customer" ||
        senderIsArtisan.length > 0
    ) {
        throw new Error("Only customer accounts can post public jobs.");
    }

    const isSmallJob = input.isSmallJob ?? isSmallJobTrade(input.trade);

    await db.insert(jobs).values({
        customerId,
        assignedArtisanId: null,
        trade: input.trade,
        isSmallJob,
        title: input.title.trim(),
        description: input.description.trim() || "See attached photo/video.",
        budget: input.budget > 0 ? Math.floor(input.budget) : null,
        city: input.city.trim(),
        suburb: input.suburb.trim(),
        mediaUrl: input.mediaUrl || null,
        mediaType: input.mediaType || null,
        status: "open",
    });

    return { success: true };
}

export async function getDashboardOffers(idToken: string) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const now = new Date();
    await db.update(users).set({ lastSeenAt: now }).where(eq(users.id, uid));

    const customerUser = alias(users, "customer_user");
    const artisanUser = alias(users, "artisan_user");
    const assignedArtisanProfile = alias(
        artisanProfiles,
        "assigned_artisan_profile",
    );

    const [currentUserRows, artisanCheck] = await Promise.all([
        db
            .select({
                name: users.name,
                avatarUrl: users.avatarUrl,
                lastSeenAt: users.lastSeenAt,
                city: users.city,
                suburb: users.suburb,
            })
            .from(users)
            .where(eq(users.id, uid))
            .limit(1),
        db
            .select({
                trade: artisanProfiles.trade,
                city: artisanProfiles.city,
                suburb: artisanProfiles.suburb,
                avgRating: artisanProfiles.avgRating,
                completedJobs: artisanProfiles.completedJobs,
                isBusiness: artisanProfiles.isBusiness,
                businessName: artisanProfiles.businessName,
                defaultTeamSize: artisanProfiles.defaultTeamSize,
            })
            .from(artisanProfiles)
            .where(eq(artisanProfiles.userId, uid))
            .limit(1),
    ]);

    const isArtisan = artisanCheck.length > 0;
    const artisanCity =
        artisanCheck[0]?.city || currentUserRows[0]?.city || null;

    let totalReviews = 0;
    if (isArtisan) {
        const [reviewCountRow] = await db
            .select({ total: count(reviews.id) })
            .from(reviews)
            .where(eq(reviews.artisanId, uid));
        totalReviews = Number(reviewCountRow?.total ?? 0);
    }

    const jobSelection = {
        id: jobs.id,
        title: jobs.title,
        description: jobs.description,
        trade: jobs.trade,
        isSmallJob: jobs.isSmallJob,
        budget: jobs.budget,
        city: jobs.city,
        suburb: jobs.suburb,
        status: jobs.status,
        mediaUrl: jobs.mediaUrl,
        mediaType: jobs.mediaType,
        additionalPeopleCount: jobs.additionalPeopleCount,
        crewNotes: jobs.crewNotes,
        customerId: jobs.customerId,
        assignedArtisanId: jobs.assignedArtisanId,
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone,
        customerAvatarUrl: customerUser.avatarUrl,
        customerLastSeenAt: customerUser.lastSeenAt,
        artisanName: artisanUser.name,
        artisanPhone: artisanUser.phone,
        artisanAvatarUrl: artisanUser.avatarUrl,
        artisanLastSeenAt: artisanUser.lastSeenAt,
        artisanIsBusiness: assignedArtisanProfile.isBusiness,
        artisanBusinessName: assignedArtisanProfile.businessName,
        reviewRating: reviews.rating,
    };

    // Always return ALL direct requests assigned to the artisan (never hidden by city spelling)
    const myJobs = await db
        .select(jobSelection)
        .from(jobs)
        .innerJoin(customerUser, eq(jobs.customerId, customerUser.id))
        .leftJoin(artisanUser, eq(jobs.assignedArtisanId, artisanUser.id))
        .leftJoin(
            assignedArtisanProfile,
            eq(jobs.assignedArtisanId, assignedArtisanProfile.userId),
        )
        .leftJoin(reviews, eq(reviews.jobId, jobs.id))
        .where(or(eq(jobs.assignedArtisanId, uid), eq(jobs.customerId, uid)))
        .orderBy(desc(jobs.id));

    let openJobs: typeof myJobs = [];
    let otherOpenJobs: typeof myJobs = [];

    if (isArtisan) {
        const allAvailableOpenJobs = await db
            .select(jobSelection)
            .from(jobs)
            .innerJoin(customerUser, eq(jobs.customerId, customerUser.id))
            .leftJoin(artisanUser, eq(jobs.assignedArtisanId, artisanUser.id))
            .leftJoin(
                assignedArtisanProfile,
                eq(jobs.assignedArtisanId, assignedArtisanProfile.userId),
            )
            .leftJoin(reviews, eq(reviews.jobId, jobs.id))
            .where(
                and(
                    eq(jobs.status, "open"),
                    isNull(jobs.assignedArtisanId),
                    ne(jobs.customerId, uid),
                ),
            )
            .orderBy(desc(jobs.id))
            .limit(40);

        const cityNeedle = (artisanCity || "").trim().toLowerCase();
        if (cityNeedle) {
            for (const j of allAvailableOpenJobs) {
                const jobCity = j.city.trim().toLowerCase();
                const jobSuburb = j.suburb.trim().toLowerCase();
                if (
                    jobCity.includes(cityNeedle) ||
                    cityNeedle.includes(jobCity) ||
                    jobSuburb.includes(cityNeedle)
                ) {
                    openJobs.push(j);
                } else {
                    otherOpenJobs.push(j);
                }
            }
        } else {
            openJobs = allAvailableOpenJobs;
        }
    }

    return {
        uid,
        isArtisan,
        isBusiness: artisanCheck[0]?.isBusiness ?? false,
        businessName: artisanCheck[0]?.businessName || null,
        artisanDefaultTeamSize: artisanCheck[0]?.defaultTeamSize ?? 1,
        artisanTrade: artisanCheck[0]?.trade || null,
        artisanCity,
        currentUser: {
            name: currentUserRows[0]?.name || "User",
            avatarUrl: currentUserRows[0]?.avatarUrl || null,
            lastSeenAt: currentUserRows[0]?.lastSeenAt ?? now,
            city: currentUserRows[0]?.city || artisanCity || "",
            suburb: currentUserRows[0]?.suburb || artisanCheck[0]?.suburb || "",
        },
        artisanStats: {
            avgRating: artisanCheck[0]?.avgRating ?? 0,
            completedJobs: artisanCheck[0]?.completedJobs ?? 0,
            totalReviews,
        },
        jobs: myJobs,
        openJobs,
        otherOpenJobs,
    };
}

export async function updateOfferStatus(
    idToken: string,
    jobId: JobId,
    newStatus: "accepted" | "declined",
    crew?: CrewArrivalInput,
) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    if (newStatus !== "accepted" && newStatus !== "declined") {
        throw new Error("Invalid job status.");
    }

    const { additionalPeopleCount, crewNotes, crewEmailText } =
        normalizeCrewInput(crew);

    const updated = await db
        .update(jobs)
        .set(
            newStatus === "accepted"
                ? {
                      status: newStatus,
                      additionalPeopleCount,
                      crewNotes,
                  }
                : { status: newStatus },
        )
        .where(
            and(
                eq(jobs.id, jobId),
                eq(jobs.assignedArtisanId, uid),
                ne(jobs.customerId, uid),
                eq(jobs.status, "pending"),
            ),
        )
        .returning({ title: jobs.title, customerId: jobs.customerId });

    if (!updated[0]) {
        throw new Error(
            "This offer is no longer pending or you do not have permission to update it.",
        );
    }

    if (newStatus === "accepted") {
        const customer = await db
            .select({ email: users.email, name: users.name })
            .from(users)
            .where(eq(users.id, updated[0].customerId))
            .limit(1);

        if (customer[0]?.email) {
            await sendNotificationEmail({
                to: customer[0].email,
                subject: `Offer Accepted: ${updated[0].title}`,
                heading: `Good news, ${customer[0].name}!`,
                body: `Your job "${updated[0].title}" has been accepted. ${crewEmailText} Open My Requests to message your artisan directly on WhatsApp.`,
                ctaLabel: "Open My Requests",
            });
        }
    }

    return {
        success: true,
        status: newStatus,
        additionalPeopleCount,
        crewNotes,
    };
}

export async function claimOpenJob(
    idToken: string,
    jobId: JobId,
    crew?: CrewArrivalInput,
) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const artisan = await db
        .select({ userId: artisanProfiles.userId })
        .from(artisanProfiles)
        .where(eq(artisanProfiles.userId, uid))
        .limit(1);

    if (artisan.length === 0) {
        throw new Error("Only registered artisans can accept open jobs.");
    }

    const { additionalPeopleCount, crewNotes, crewEmailText } =
        normalizeCrewInput(crew);

    // Hard guard: ne(jobs.customerId, uid) ensures an artisan can never claim their own job
    const updated = await db
        .update(jobs)
        .set({
            assignedArtisanId: uid,
            status: "accepted",
            additionalPeopleCount,
            crewNotes,
        })
        .where(
            and(
                eq(jobs.id, jobId),
                eq(jobs.status, "open"),
                isNull(jobs.assignedArtisanId),
                ne(jobs.customerId, uid),
            ),
        )
        .returning({ title: jobs.title, customerId: jobs.customerId });

    if (updated.length === 0) {
        throw new Error(
            "This job is no longer available or belongs to your own account.",
        );
    }

    const customer = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, updated[0].customerId))
        .limit(1);

    if (customer[0]?.email) {
        await sendNotificationEmail({
            to: customer[0].email,
            subject: `Artisan Found: ${updated[0].title}`,
            heading: "An artisan accepted your job!",
            body: `A local artisan accepted "${updated[0].title}". ${crewEmailText} Open My Requests to chat with them on WhatsApp.`,
            ctaLabel: "Open My Requests",
        });
    }

    return { success: true, additionalPeopleCount, crewNotes };
}

export async function requestJobCompletion(idToken: string, jobId: JobId) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const updated = await db
        .update(jobs)
        .set({ status: "awaiting_confirmation" })
        .where(
            and(
                eq(jobs.id, jobId),
                eq(jobs.assignedArtisanId, uid),
                eq(jobs.status, "accepted"),
            ),
        )
        .returning({ title: jobs.title, customerId: jobs.customerId });

    if (updated.length === 0) {
        throw new Error("Only an accepted job can be marked as work done.");
    }

    const customer = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, updated[0].customerId))
        .limit(1);

    if (customer[0]?.email) {
        await sendNotificationEmail({
            to: customer[0].email,
            subject: `Confirm Completed Work: ${updated[0].title}`,
            heading: `Hi ${customer[0].name}, please confirm your job`,
            body: `Your artisan marked "${updated[0].title}" as finished. Open My Requests to confirm the work is done and leave a rating.`,
            ctaLabel: "Confirm & Rate Job",
        });
    }

    return { success: true, status: "awaiting_confirmation" as const };
}

export async function confirmJobCompletionAndRate(input: {
    idToken: string;
    jobId: JobId;
    rating?: number | null;
    comment?: string;
}) {
    const decoded = await adminAuth.verifyIdToken(input.idToken);
    const customerId = decoded.uid;

    if ((input.comment || "").trim().length > 2000) {
        throw new Error("Please keep your review under 2,000 characters.");
    }

    const [job] = await db
        .select()
        .from(jobs)
        .where(and(eq(jobs.id, input.jobId), eq(jobs.customerId, customerId)))
        .limit(1);

    if (!job) {
        throw new Error("Job not found.");
    }
    if (job.status !== "accepted" && job.status !== "awaiting_confirmation") {
        throw new Error("This job cannot be confirmed in its current state.");
    }
    if (!job.assignedArtisanId || job.assignedArtisanId === customerId) {
        throw new Error("No valid artisan is assigned to this job.");
    }

    await db
        .update(jobs)
        .set({ status: "completed" })
        .where(eq(jobs.id, input.jobId));

    const validRating =
        typeof input.rating === "number" &&
        Number.isInteger(input.rating) &&
        input.rating >= 1 &&
        input.rating <= 5
            ? input.rating
            : null;

    if (validRating !== null) {
        const existing = await db
            .select({ id: reviews.id })
            .from(reviews)
            .where(eq(reviews.jobId, job.id))
            .limit(1);

        if (existing.length === 0) {
            await db.insert(reviews).values({
                jobId: job.id,
                artisanId: job.assignedArtisanId,
                customerId,
                rating: validRating,
                comment: input.comment?.trim() || null,
            });
        }
    }

    const stats = await recalculateArtisanStats(job.assignedArtisanId);

    const artisan = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, job.assignedArtisanId))
        .limit(1);

    if (artisan[0]?.email) {
        await sendNotificationEmail({
            to: artisan[0].email,
            subject: `Job Confirmed Completed: ${job.title}`,
            heading: `Nice work, ${artisan[0].name}!`,
            body:
                validRating !== null
                    ? `Your customer confirmed "${job.title}" is completed and gave you ${validRating}/5 stars. Your new average rating is ${stats.avgRating}/5.`
                    : `Your customer confirmed "${job.title}" is completed. Your verified completed job count is now ${stats.completedJobs}.`,
            ctaLabel: "View Your Rating",
        });
    }

    return { success: true, status: "completed" as const, stats };
}

export async function submitJobReview(
    idToken: string,
    jobId: JobId,
    rating: number,
    comment?: string,
) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const customerId = decoded.uid;

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new Error("Rating must be a whole number between 1 and 5 stars.");
    }
    if ((comment || "").trim().length > 2000) {
        throw new Error("Please keep your review under 2,000 characters.");
    }

    const [job] = await db
        .select({
            id: jobs.id,
            status: jobs.status,
            customerId: jobs.customerId,
            assignedArtisanId: jobs.assignedArtisanId,
        })
        .from(jobs)
        .where(and(eq(jobs.id, jobId), eq(jobs.customerId, customerId)))
        .limit(1);

    if (
        !job ||
        job.status !== "completed" ||
        !job.assignedArtisanId ||
        job.assignedArtisanId === customerId
    ) {
        throw new Error("You can only rate a completed job.");
    }

    const existing = await db
        .select({ id: reviews.id })
        .from(reviews)
        .where(eq(reviews.jobId, job.id))
        .limit(1);

    if (existing.length > 0) {
        throw new Error("You have already rated this job.");
    }

    await db.insert(reviews).values({
        jobId: job.id,
        artisanId: job.assignedArtisanId,
        customerId,
        rating,
        comment: comment?.trim() || null,
    });

    const stats = await recalculateArtisanStats(job.assignedArtisanId);
    return { success: true, avgRating: stats.avgRating };
}

export async function cancelJob(idToken: string, jobId: JobId) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const [job] = await db
        .select()
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

    if (!job) {
        throw new Error("Job not found.");
    }

    const isCustomer = job.customerId === uid;
    const isArtisan = job.assignedArtisanId === uid;

    if (!isCustomer && !isArtisan) {
        throw new Error("You are not authorized to cancel this job.");
    }

    if (
        job.status === "completed" ||
        job.status === "cancelled" ||
        job.status === "declined"
    ) {
        throw new Error(`Cannot cancel a job that is already ${job.status}.`);
    }

    await db
        .update(jobs)
        .set({ status: "cancelled" })
        .where(eq(jobs.id, jobId));

    const otherUserId = isCustomer ? job.assignedArtisanId : job.customerId;
    if (otherUserId) {
        const otherUser = await db
            .select({ email: users.email, name: users.name })
            .from(users)
            .where(eq(users.id, otherUserId))
            .limit(1);

        if (otherUser[0]?.email) {
            await sendNotificationEmail({
                to: otherUser[0].email,
                subject: `Job Cancelled: ${job.title}`,
                heading: `Update on "${job.title}"`,
                body: `The ${isCustomer ? "customer" : "artisan"} cancelled this job because terms were not finalized. Open your dashboard to view other opportunities.`,
                ctaLabel: "Open Dashboard",
            });
        }
    }

    return { success: true, status: "cancelled" as const };
}
