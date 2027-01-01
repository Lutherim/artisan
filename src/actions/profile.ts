"use server";

import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/db";
import { users, artisanProfiles, portfolioItems } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { ALLOWED_TRADES } from "@/lib/trades";
import {
    sanitizeText,
    validateSALocation,
    parseAdditionalTrades,
    serializeAdditionalTrades,
    cleanPhone,
    REGEX,
} from "@/lib/validation";
import { findCanonicalSACity, findCanonicalSASuburb } from "@/lib/sa-locations";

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
                additionalTrades: artisanProfiles.additionalTrades,
                bio: artisanProfiles.bio,
                qualifications: artisanProfiles.qualifications,
                coverImageUrl: artisanProfiles.coverImageUrl,
                avgRating: artisanProfiles.avgRating,
                completedJobs: artisanProfiles.completedJobs,
                isBusiness: artisanProfiles.isBusiness,
                businessName: artisanProfiles.businessName,
                registrationNumber: artisanProfiles.registrationNumber,
                defaultTeamSize: artisanProfiles.defaultTeamSize,
                isVerified: artisanProfiles.isVerified,
                verifiedAt: artisanProfiles.verifiedAt,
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

    const artisanRow = artisanRows[0] || null;

    return {
        user: userRows[0],
        artisan: artisanRow
            ? {
                  ...artisanRow,
                  additionalTradesList: parseAdditionalTrades(
                      artisanRow.additionalTrades,
                  ),
              }
            : null,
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
    additionalTrades?: string[];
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

    const cleanName = sanitizeText(input.name, 60);
    if (!REGEX.name.test(cleanName)) {
        throw new Error(
            "Enter a valid full name (letters only, 2–60 characters).",
        );
    }

    const cleanedPhone = cleanPhone(input.phone || "");
    if (cleanedPhone && !REGEX.saPhone.test(cleanedPhone)) {
        throw new Error("Enter a valid South African phone number.");
    }

    const locErr = validateSALocation(input.city, input.suburb);
    if (locErr) {
        throw new Error(locErr);
    }
    const canonicalCity = findCanonicalSACity(input.city)!;
    const canonicalSuburb = findCanonicalSASuburb(canonicalCity, input.suburb)!;

    if (input.trade && !ALLOWED_TRADES.has(input.trade.trim())) {
        throw new Error("Choose a valid primary trade.");
    }
    if (
        (input.bio || "").length > 2000 ||
        (input.qualifications || "").length > 1500
    ) {
        throw new Error("Your bio or qualifications are too long.");
    }

    validateCloudinaryUrl(input.avatarUrl);
    validateCloudinaryUrl(input.coverImageUrl);

    await db
        .update(users)
        .set({
            name: cleanName,
            phone: cleanedPhone || null,
            city: canonicalCity,
            suburb: canonicalSuburb,
            lastSeenAt: new Date(),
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

        const cleanBusinessName =
            input.businessName !== undefined
                ? sanitizeText(input.businessName || "", 100) || null
                : undefined;
        const cleanRegNo =
            input.registrationNumber !== undefined
                ? sanitizeText(input.registrationNumber || "", 50) || null
                : undefined;
        const serializedExtra =
            input.additionalTrades !== undefined
                ? serializeAdditionalTrades(
                      input.additionalTrades,
                      input.trade?.trim(),
                  )
                : undefined;

        await db
            .update(artisanProfiles)
            .set({
                trade: input.trade?.trim() || undefined,
                ...(serializedExtra !== undefined
                    ? { additionalTrades: serializedExtra }
                    : {}),
                bio: sanitizeText(input.bio || "", 2000) || null,
                qualifications:
                    sanitizeText(input.qualifications || "", 1500) || null,
                city: canonicalCity,
                suburb: canonicalSuburb,
                ...(input.coverImageUrl !== undefined
                    ? { coverImageUrl: input.coverImageUrl }
                    : {}),
                ...(input.isBusiness !== undefined
                    ? { isBusiness: input.isBusiness }
                    : {}),
                ...(cleanBusinessName !== undefined
                    ? { businessName: cleanBusinessName }
                    : {}),
                ...(cleanRegNo !== undefined
                    ? { registrationNumber: cleanRegNo }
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

    const cleanTitle = sanitizeText(input.title, 120);
    if (!cleanTitle || cleanTitle.length < 2) {
        throw new Error("Give this project a title (2 to 120 characters).");
    }
    const cleanDesc = sanitizeText(input.description || "", 1500) || null;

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
            title: cleanTitle,
            description: cleanDesc,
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
