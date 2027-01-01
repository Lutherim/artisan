"use server";

import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/db";
import { users, artisanProfiles, jobs } from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { parseAdditionalTrades } from "@/lib/validation";

async function requireAdmin(idToken: string) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const allowedEmails = (process.env.ADMIN_EMAILS || "")
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

    if (
        !decoded.email ||
        allowedEmails.length === 0 ||
        !allowedEmails.includes(decoded.email.toLowerCase())
    ) {
        throw new Error("Unauthorized: Admin access is restricted.");
    }
    return decoded;
}

export async function getAdminDashboardData(idToken: string) {
    await requireAdmin(idToken);

    const customerUser = alias(users, "admin_customer");
    const artisanUser = alias(users, "admin_artisan");

    const [providers, allJobs] = await Promise.all([
        db
            .select({
                userId: artisanProfiles.userId,
                name: users.name,
                email: users.email,
                phone: users.phone,
                avatarUrl: users.avatarUrl,
                trade: artisanProfiles.trade,
                additionalTrades: artisanProfiles.additionalTrades,
                city: artisanProfiles.city,
                suburb: artisanProfiles.suburb,
                isBusiness: artisanProfiles.isBusiness,
                businessName: artisanProfiles.businessName,
                registrationNumber: artisanProfiles.registrationNumber,
                defaultTeamSize: artisanProfiles.defaultTeamSize,
                isVerified: artisanProfiles.isVerified,
                verifiedAt: artisanProfiles.verifiedAt,
                avgRating: artisanProfiles.avgRating,
                completedJobs: artisanProfiles.completedJobs,
                createdAt: artisanProfiles.createdAt,
            })
            .from(artisanProfiles)
            .innerJoin(users, eq(artisanProfiles.userId, users.id))
            .orderBy(
                asc(artisanProfiles.isVerified),
                desc(artisanProfiles.createdAt),
            ),
        db
            .select({
                id: jobs.id,
                title: jobs.title,
                trade: jobs.trade,
                isSmallJob: jobs.isSmallJob,
                budget: jobs.budget,
                city: jobs.city,
                suburb: jobs.suburb,
                status: jobs.status,
                additionalPeopleCount: jobs.additionalPeopleCount,
                createdAt: jobs.createdAt,
                completedAt: jobs.completedAt,
                customerName: customerUser.name,
                artisanName: artisanUser.name,
            })
            .from(jobs)
            .innerJoin(customerUser, eq(jobs.customerId, customerUser.id))
            .leftJoin(artisanUser, eq(jobs.assignedArtisanId, artisanUser.id))
            .orderBy(desc(jobs.id))
            .limit(100),
    ]);

    return {
        providers: providers.map((p) => ({
            ...p,
            additionalTradesList: parseAdditionalTrades(p.additionalTrades),
        })),
        jobs: allJobs,
    };
}

export async function setArtisanVerification(
    idToken: string,
    artisanUserId: string,
    verified: boolean,
) {
    await requireAdmin(idToken);

    const updated = await db
        .update(artisanProfiles)
        .set({
            isVerified: verified,
            verifiedAt: verified ? new Date() : null,
            updatedAt: new Date(),
        })
        .where(eq(artisanProfiles.userId, artisanUserId))
        .returning({ userId: artisanProfiles.userId });

    if (!updated[0]) {
        throw new Error("Artisan or business profile not found.");
    }

    return { success: true, isVerified: verified };
}
