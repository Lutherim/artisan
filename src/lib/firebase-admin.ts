import { cert, getApps, initializeApp, App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

function formatPrivateKey(rawKey?: string): string | undefined {
    if (!rawKey) return undefined;
    return rawKey.replace(/^"|"$/g, "").replace(/\\n/g, "\n");
}

function getAdminApp(): App {
    const existing = getApps();
    if (existing.length > 0) {
        return existing[0];
    }

    const projectId =
        process.env.FIREBASE_PROJECT_ID ||
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = formatPrivateKey(process.env.FIREBASE_PRIVATE_KEY);

    if (!projectId || !clientEmail || !privateKey) {
        throw new Error(
            "Missing Firebase Admin credentials. Check FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, and NEXT_PUBLIC_FIREBASE_PROJECT_ID.",
        );
    }

    return initializeApp({
        credential: cert({
            projectId,
            clientEmail,
            privateKey,
        }),
    });
}

export const adminApp = getAdminApp();
export const adminAuth = getAuth(adminApp);
