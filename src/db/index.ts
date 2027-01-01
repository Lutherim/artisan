import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
    throw new Error(
        "DATABASE_URL is missing. Add your Neon connection string to .env.local and Vercel environment variables.",
    );
}

const sql = neon(databaseUrl);
export const db = drizzle(sql, { schema });

export async function withDbRetry<T>(
    operation: () => Promise<T>,
    retries = 2,
): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            return await operation();
        } catch (error) {
            lastError = error;
            if (attempt < retries) {
                await new Promise((resolve) =>
                    setTimeout(resolve, 250 * (attempt + 1)),
                );
            }
        }
    }
    throw lastError;
}
