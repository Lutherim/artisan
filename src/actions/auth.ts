"use server";

import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/db";
import { users, artisanProfiles } from "@/db/schema";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { ALLOWED_TRADES } from "@/lib/trades";
import {
    cleanPhone,
    REGEX,
    sanitizeText,
    serializeAdditionalTrades,
    validateSALocation,
} from "@/lib/validation";
import { findCanonicalSACity, findCanonicalSASuburb } from "@/lib/sa-locations";

interface SyncUserInput {
    idToken: string;
    name: string;
    phone?: string;
    role: "customer" | "artisan";
    city: string;
    suburb: string;
    trade?: string;
    additionalTrades?: string[];
    isBusiness?: boolean;
    businessName?: string;
    registrationNumber?: string;
    defaultTeamSize?: number;
}

export async function syncUserToNeon(input: SyncUserInput) {
    const decoded = await adminAuth.verifyIdToken(input.idToken);
    const uid = decoded.uid;
    const email = decoded.email;

    if (!email) {
        throw new Error("Account must have a verified email address.");
    }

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

    await db
        .insert(users)
        .values({
            id: uid,
            name: cleanName,
            email,
            phone: cleanedPhone || null,
            role: input.role,
            city: canonicalCity,
            suburb: canonicalSuburb,
            lastSeenAt: new Date(),
        })
        .onConflictDoUpdate({
            target: users.id,
            set: {
                name: cleanName,
                phone: cleanedPhone || null,
                city: canonicalCity,
                suburb: canonicalSuburb,
                lastSeenAt: new Date(),
            },
        });

    if (input.role === "artisan" && input.trade) {
        if (!ALLOWED_TRADES.has(input.trade.trim())) {
            throw new Error("Choose a valid primary trade.");
        }

        const isBusiness = Boolean(input.isBusiness);
        const safeTeamSize = Math.min(
            Math.max(Math.floor(Number(input.defaultTeamSize) || 1), 1),
            50,
        );
        const serializedExtra = serializeAdditionalTrades(
            input.additionalTrades,
            input.trade.trim(),
        );

        await db
            .insert(artisanProfiles)
            .values({
                userId: uid,
                trade: input.trade.trim(),
                additionalTrades: serializedExtra,
                city: canonicalCity,
                suburb: canonicalSuburb,
                isBusiness,
                businessName: isBusiness
                    ? sanitizeText(input.businessName || "", 100) || null
                    : null,
                registrationNumber: isBusiness
                    ? sanitizeText(input.registrationNumber || "", 50) || null
                    : null,
                defaultTeamSize: safeTeamSize,
                isVerified: false,
            })
            .onConflictDoNothing();
    }

    return { success: true, uid };
}

/**
 * Throttled presence update: only writes to PostgreSQL if lastSeenAt is null
 * or older than 2.5 minutes. (When scaling past thousands of concurrent tabs,
 * swap this single function to Upstash Redis with a 300s TTL key.)
 */
export async function updateUserPresence(idToken: string) {
    try {
        const decoded = await adminAuth.verifyIdToken(idToken);
        const throttleCutoff = new Date(Date.now() - 150_000);

        await db
            .update(users)
            .set({ lastSeenAt: new Date() })
            .where(
                and(
                    eq(users.id, decoded.uid),
                    or(
                        isNull(users.lastSeenAt),
                        lt(users.lastSeenAt, throttleCutoff),
                    ),
                ),
            );
        return { success: true };
    } catch {
        return { success: false };
    }
}
