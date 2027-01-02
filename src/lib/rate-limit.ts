import { db } from "@/db";
import { jobs } from "@/db/schema";
import { and, count, eq, gte } from "drizzle-orm";

// Fast in-memory burst guard (stops rapid double-clicks / script hammering)
const burstBuckets = new Map<string, number[]>();

export function assertBurstLimit(
    key: string,
    maxRequests = 4,
    windowMs = 60_000,
) {
    const now = Date.now();
    const recent = (burstBuckets.get(key) ?? []).filter(
        (ts) => now - ts < windowMs,
    );

    if (recent.length >= maxRequests) {
        throw new Error(
            "You are sending requests too quickly. Please wait a minute and try again.",
        );
    }

    recent.push(now);
    burstBuckets.set(key, recent);

    // Keep memory tidy in long-lived instances
    if (burstBuckets.size > 500) {
        for (const [k, timestamps] of burstBuckets.entries()) {
            const active = timestamps.filter((ts) => now - ts < windowMs);
            if (active.length === 0) {
                burstBuckets.delete(k);
            } else {
                burstBuckets.set(k, active);
            }
        }
    }
}

/**
 * Serverless-safe rate limit backed by Neon PostgreSQL:
 * - Max 5 job postings / direct offers per 10 minutes
 * - Max 15 job postings / direct offers per 24 hours
 */
export async function assertJobCreationRateLimit(customerId: string) {
    assertBurstLimit(`job_create:${customerId}`, 3, 60_000);

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [shortWindow, dailyWindow] = await Promise.all([
        db
            .select({ total: count(jobs.id) })
            .from(jobs)
            .where(
                and(
                    eq(jobs.customerId, customerId),
                    gte(jobs.createdAt, tenMinutesAgo),
                ),
            ),
        db
            .select({ total: count(jobs.id) })
            .from(jobs)
            .where(
                and(
                    eq(jobs.customerId, customerId),
                    gte(jobs.createdAt, twentyFourHoursAgo),
                ),
            ),
    ]);

    const recent10Min = Number(shortWindow[0]?.total ?? 0);
    const recent24Hr = Number(dailyWindow[0]?.total ?? 0);

    if (recent10Min >= 5) {
        throw new Error(
            "You have sent several requests in the last few minutes. Please wait 10 minutes before sending another.",
        );
    }

    if (recent24Hr >= 15) {
        throw new Error(
            "Daily request limit reached (15 jobs/offers per 24 hours). Please try again tomorrow.",
        );
    }
}
