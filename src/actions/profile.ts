"use server";

import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/db";
import { users, artisanProfiles, portfolioItems } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { ALLOWED_TRADES } from "@/lib/trades";

type PortfolioItemId = typeof portfolioItems.$inferSelect.id;

function validateCloudinaryUrl(value: string | null | undefined) {
    if (!value) return;
    let parsed: URL;
    try {
        parsed = new URL(value);
    } catch {
        throw new Error("One of the uploaded media URLs is invalid.");
    }
    if (
        parsed.protocol !== "https:" ||
        parsed.hostname !== "res.cloudinary.com"
    ) {
        throw new Error(
            "Profile media must be uploaded through the approved image service.",
        );
    }
}

export async function getMyProfile(idToken: string) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const [userRows, artisanRows, portfolioRows] = await Promise.all([
        db
            .select({
                id: users.id,
                name: users.name,
                email: users.email,
                phone: users.phone,
                city: users.city,
                suburb: users.suburb,
                avatarUrl: users.avatarUrl,
            })
            .from(users)
            .where(eq(users.id, uid))
            .limit(1),
        db
            .select({
                trade: artisanProfiles.trade,
                bio: artisanProfiles.bio,
                qualifications: artisanProfiles.qualifications,
                coverImageUrl: artisanProfiles.coverImageUrl,
                avgRating: artisanProfiles.avgRating,
                completedJobs: artisanProfiles.completedJobs,
                isBusiness: artisanProfiles.isBusiness,
                businessName: artisanProfiles.businessName,
                registrationNumber: artisanProfiles.registrationNumber,
                defaultTeamSize: artisanProfiles.defaultTeamSize,
            })
            .from(artisanProfiles)
            .where(eq(artisanProfiles.userId, uid))
            .limit(1),
        db
            .select({
                id: portfolioItems.id,
                title: portfolioItems.title,
                description: portfolioItems.description,
                beforeImageUrl: portfolioItems.beforeImageUrl,
                afterImageUrl: portfolioItems.afterImageUrl,
                videoUrl: portfolioItems.videoUrl,
            })
            .from(portfolioItems)
            .where(eq(portfolioItems.artisanId, uid))
            .orderBy(desc(portfolioItems.id)),
    ]);

    if (!userRows[0]) {
        throw new Error("Profile not found.");
    }

    return {
        user: userRows[0],
        artisan: artisanRows[0] || null,
        portfolio: portfolioRows,
    };
}

interface UpdateProfileInput {
    idToken: string;
    name: string;
    phone: string;
    city: string;
    suburb: string;
    avatarUrl?: string | null;
    trade?: string;
    bio?: string;
    qualifications?: string;
    coverImageUrl?: string | null;
    isBusiness?: boolean;
    businessName?: string | null;
    registrationNumber?: string | null;
    defaultTeamSize?: number;
}

export async function updateMyProfile(input: UpdateProfileInput) {
    const decoded = await adminAuth.verifyIdToken(input.idToken);
    const uid = decoded.uid;

    if (!input.name.trim() || input.name.trim().length > 60) {
        throw new Error("Enter a name between 1 and 60 characters.");
    }
    if (!input.city.trim() || input.city.trim().length > 80) {
        throw new Error("Enter a valid city or town.");
    }
    if (!input.suburb.trim() || input.suburb.trim().length > 100) {
        throw new Error("Enter a valid suburb or area.");
    }
    if (input.trade && !ALLOWED_TRADES.has(input.trade.trim())) {
        throw new Error("Choose a valid artisan trade.");
    }
    if (
        (input.bio || "").length > 2000 ||
        (input.qualifications || "").length > 1500
    ) {
        throw new Error("Your bio or qualifications are too long.");
    }
    if ((input.businessName || "").trim().length > 100) {
        throw new Error("Keep your business name under 100 characters.");
    }
    if ((input.registrationNumber || "").trim().length > 50) {
        throw new Error("Keep your registration number under 50 characters.");
    }
    validateCloudinaryUrl(input.avatarUrl);
    validateCloudinaryUrl(input.coverImageUrl);

    await db
        .update(users)
        .set({
            name: input.name.trim(),
            phone: input.phone.trim() || null,
            city: input.city.trim(),
            suburb: input.suburb.trim(),
            ...(input.avatarUrl !== undefined
                ? { avatarUrl: input.avatarUrl }
                : {}),
        })
        .where(eq(users.id, uid));

    const existingArtisan = await db
        .select({ userId: artisanProfiles.userId })
        .from(artisanProfiles)
        .where(eq(artisanProfiles.userId, uid))
        .limit(1);

    if (existingArtisan.length > 0) {
        const safeTeamSize =
            input.defaultTeamSize !== undefined
                ? Math.min(
                      Math.max(
                          Math.floor(Number(input.defaultTeamSize) || 1),
                          1,
                      ),
                      50,
                  )
                : undefined;

        await db
            .update(artisanProfiles)
            .set({
                trade: input.trade?.trim() || undefined,
                bio: input.bio?.trim() || null,
                qualifications: input.qualifications?.trim() || null,
                city: input.city.trim(),
                suburb: input.suburb.trim(),
                ...(input.coverImageUrl !== undefined
                    ? { coverImageUrl: input.coverImageUrl }
                    : {}),
                ...(input.isBusiness !== undefined
                    ? { isBusiness: input.isBusiness }
                    : {}),
                ...(input.businessName !== undefined
                    ? { businessName: input.businessName?.trim() || null }
                    : {}),
                ...(input.registrationNumber !== undefined
                    ? {
                          registrationNumber:
                              input.registrationNumber?.trim() || null,
                      }
                    : {}),
                ...(safeTeamSize !== undefined
                    ? { defaultTeamSize: safeTeamSize }
                    : {}),
                updatedAt: new Date(),
            })
            .where(eq(artisanProfiles.userId, uid));
    }

    return { success: true };
}

interface AddPortfolioInput {
    idToken: string;
    title: string;
    description?: string;
    beforeImageUrl?: string | null;
    afterImageUrl?: string | null;
    videoUrl?: string | null;
}

export async function addPortfolioItem(input: AddPortfolioInput) {
    const decoded = await adminAuth.verifyIdToken(input.idToken);
    const uid = decoded.uid;

    if (!input.title.trim() || input.title.trim().length > 120) {
        throw new Error("Give this project a title (up to 120 characters).");
    }
    if ((input.description || "").length > 1500) {
        throw new Error(
            "Please keep the project description under 1,500 characters.",
        );
    }

    const artisan = await db
        .select({ userId: artisanProfiles.userId })
        .from(artisanProfiles)
        .where(eq(artisanProfiles.userId, uid))
        .limit(1);
    if (!artisan[0]) {
        throw new Error("Only artisan accounts can add portfolio projects.");
    }

    validateCloudinaryUrl(input.beforeImageUrl);
    validateCloudinaryUrl(input.afterImageUrl);
    validateCloudinaryUrl(input.videoUrl);

    if (!input.beforeImageUrl && !input.afterImageUrl && !input.videoUrl) {
        throw new Error(
            "Upload at least one photo or short video of your work.",
        );
    }

    const [created] = await db
        .insert(portfolioItems)
        .values({
            artisanId: uid,
            title: input.title.trim(),
            description: input.description?.trim() || null,
            beforeImageUrl: input.beforeImageUrl || null,
            afterImageUrl: input.afterImageUrl || null,
            videoUrl: input.videoUrl || null,
        })
        .returning({
            id: portfolioItems.id,
            title: portfolioItems.title,
            description: portfolioItems.description,
            beforeImageUrl: portfolioItems.beforeImageUrl,
            afterImageUrl: portfolioItems.afterImageUrl,
            videoUrl: portfolioItems.videoUrl,
        });

    return { success: true, item: created };
}

export async function deletePortfolioItem(
    idToken: string,
    itemId: PortfolioItemId,
) {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    await db
        .delete(portfolioItems)
        .where(
            and(
                eq(portfolioItems.id, itemId),
                eq(portfolioItems.artisanId, uid),
            ),
        );

    return { success: true };
}
