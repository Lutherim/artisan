import type { MetadataRoute } from "next";
import { db } from "@/db";
import { artisanProfiles } from "@/db/schema";

const SITE_URL =
    process.env.NEXT_PUBLIC_SITE_URL || "https://artisanfind.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const artisans = await db
        .select({
            userId: artisanProfiles.userId,
            updatedAt: artisanProfiles.updatedAt,
        })
        .from(artisanProfiles);

    const staticRoutes: MetadataRoute.Sitemap = [
        {
            url: SITE_URL,
            lastModified: new Date(),
            changeFrequency: "daily",
            priority: 1,
        },
        {
            url: `${SITE_URL}/post-job`,
            lastModified: new Date(),
            changeFrequency: "weekly",
            priority: 0.8,
        },
    ];

    const artisanRoutes: MetadataRoute.Sitemap = artisans.map((artisan) => ({
        url: `${SITE_URL}/artisans/${artisan.userId}`,
        lastModified: artisan.updatedAt ?? new Date(),
        changeFrequency: "weekly",
        priority: 0.9,
    }));

    return [...staticRoutes, ...artisanRoutes];
}
