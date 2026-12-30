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
        await db
            .insert(artisanProfiles)
            .values({
                userId: uid,
                trade: input.trade,
                city: input.city,
                suburb: input.suburb,
            })
            .onConflictDoNothing();
    }

    return { success: true, uid };
}
