"use server";

import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/db";
import { artisanProfiles, jobs, reviews } from "@/db/schema";
import { and, avg, count, eq } from "drizzle-orm";

type JobId = typeof jobs.$inferSelect.id;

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

    const rawAverage = Number(ratingRows[0]?.average ?? 0);
    const roundedAverage = Math.round(rawAverage * 10) / 10;
    const totalCompleted = Number(completedRows[0]?.totalCompleted ?? 0);

    await db
        .update(artisanProfiles)
        .set({
            avgRating: roundedAverage,
            completedJobs: totalCompleted,
            updatedAt: new Date(),
        })
        .where(eq(artisanProfiles.userId, artisanId));

    return {
        avgRating: roundedAverage,
        totalReviews: Number(ratingRows[0]?.totalReviews ?? 0),
        completedJobs: totalCompleted,
    };
}

/**
 * Step 1 of completion: Artisan marks work done.
 * Job stays in "awaiting_confirmation" until the customer verifies it.
 */
export async function requestJobCompletion(idToken: string, jobId: JobId) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const [job] = await db
        .select()
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

    if (!job) throw new Error("Job not found.");
    if (job.assignedArtisanId !== uid) {
        throw new Error("Only the assigned artisan can mark work done.");
    }
    if (job.status !== "accepted") {
        throw new Error("Only an accepted job can be marked as done.");
    }

    await db
        .update(jobs)
        .set({ status: "awaiting_confirmation" })
        .where(eq(jobs.id, jobId));

    return { success: true, status: "awaiting_confirmation" as const };
}

/**
 * Step 2 of completion: Customer verifies the job was actually done & rates 1–5.
 * Recalculates the artisan's true average across ALL customer reviews.
 */
export async function confirmJobCompletionAndRate(input: {
    idToken: string;
    jobId: JobId;
    rating?: number | null;
    comment?: string;
}) {
    const decoded = await adminAuth.verifyIdToken(input.idToken);
    const uid = decoded.uid;

    const [job] = await db
        .select()
        .from(jobs)
        .where(eq(jobs.id, input.jobId))
        .limit(1);

    if (!job) throw new Error("Job not found.");
    if (job.customerId !== uid) {
        throw new Error("Only the customer can confirm job completion.");
    }
    if (job.status !== "accepted" && job.status !== "awaiting_confirmation") {
        throw new Error("This job cannot be confirmed in its current state.");
    }
    if (!job.assignedArtisanId) {
        throw new Error("No artisan is assigned to this job.");
    }

    await db
        .update(jobs)
        .set({ status: "completed" })
        .where(eq(jobs.id, input.jobId));

    // Only record a review if the customer chose a rating (1–5).
    // Note: If you truly want unrated confirmed jobs to force a fallback score,
    // replace `input.rating` with `input.rating ?? 1` below (not recommended for fair ratings).
    const validRating =
        typeof input.rating === "number" &&
        input.rating >= 1 &&
        input.rating <= 5
            ? Math.round(input.rating)
            : null;

    if (validRating !== null) {
        const existingReview = await db
            .select({ id: reviews.id })
            .from(reviews)
            .where(eq(reviews.jobId, input.jobId))
            .limit(1);

        if (existingReview.length === 0) {
            await db.insert(reviews).values({
                jobId: input.jobId,
                artisanId: job.assignedArtisanId,
                customerId: uid,
                rating: validRating,
                comment: input.comment?.trim() || null,
            });
        }
    }

    const stats = await recalculateArtisanStats(job.assignedArtisanId);
    return { success: true, status: "completed" as const, stats };
}

/**
 * Either the customer or the assigned artisan can cancel if they don't agree
 * on price/terms (even after the offer was accepted).
 */
export async function cancelJob(idToken: string, jobId: JobId) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const [job] = await db
        .select()
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

    if (!job) throw new Error("Job not found.");

    const isParticipant =
        job.customerId === uid || job.assignedArtisanId === uid;
    if (!isParticipant) {
        throw new Error("You are not authorized to cancel this job.");
    }

    if (job.status === "completed" || job.status === "cancelled") {
        throw new Error(`Cannot cancel a job that is already ${job.status}.`);
    }

    await db
        .update(jobs)
        .set({ status: "cancelled" })
        .where(eq(jobs.id, jobId));

    return { success: true, status: "cancelled" as const };
}
