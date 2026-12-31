"use server";

import { adminAuth } from "@/lib/firebase-admin";
import { db } from "@/db";
import { users, artisanProfiles } from "@/db/schema";

interface SyncUserInput {
    idToken: string;
    name: string;
    phone?: string;
    role: "customer" | "artisan";
    city: string;
    suburb: string;
    trade?: string;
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

    await db
        .insert(users)
        .values({
            id: uid,
            name: input.name,
            email,
            phone: input.phone?.trim() || null,
            role: input.role,
            city: input.city,
            suburb: input.suburb,
        })
        .onConflictDoUpdate({
            target: users.id,
            set: {
                name: input.name,
                phone: input.phone?.trim() || null,
                city: input.city,
                suburb: input.suburb,
            },
        });

    if (input.role === "artisan" && input.trade) {
        const isBusiness = Boolean(input.isBusiness);
        const safeTeamSize = Math.min(
            Math.max(Math.floor(Number(input.defaultTeamSize) || 1), 1),
            50,
        );

        await db
            .insert(artisanProfiles)
            .values({
                userId: uid,
                trade: input.trade,
                city: input.city,
                suburb: input.suburb,
                isBusiness,
                businessName: isBusiness
                    ? input.businessName?.trim() || null
                    : null,
                registrationNumber: isBusiness
                    ? input.registrationNumber?.trim() || null
                    : null,
                defaultTeamSize: safeTeamSize,
            })
            .onConflictDoNothing();
    }

    return { success: true, uid };
}
