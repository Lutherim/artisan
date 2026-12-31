import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { users, artisanProfiles, portfolioItems } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import SendOfferModal from "@/components/SendOfferModal";
import { getTradeCoverPlaceholder } from "@/lib/placeholders";
import ImageWithFallback from "@/components/ImageWithFallback";

const SITE_URL =
    process.env.NEXT_PUBLIC_SITE_URL || "https://artisanfind.vercel.app";

interface ArtisanPageProps {
    params: Promise<{ id: string }>;
}

async function getArtisanById(id: string) {
    const rows = await db
        .select({
            id: users.id,
            name: users.name,
            avatarUrl: users.avatarUrl,
            trade: artisanProfiles.trade,
            bio: artisanProfiles.bio,
            qualifications: artisanProfiles.qualifications,
            coverImageUrl: artisanProfiles.coverImageUrl,
            city: artisanProfiles.city,
            suburb: artisanProfiles.suburb,
            avgRating: artisanProfiles.avgRating,
            completedJobs: artisanProfiles.completedJobs,
            isBusiness: artisanProfiles.isBusiness,
            businessName: artisanProfiles.businessName,
            registrationNumber: artisanProfiles.registrationNumber,
            defaultTeamSize: artisanProfiles.defaultTeamSize,
        })
        .from(artisanProfiles)
        .innerJoin(users, eq(artisanProfiles.userId, users.id))
        .where(eq(artisanProfiles.userId, id))
        .limit(1);

    return rows[0] ?? null;
}

export async function generateMetadata({
    params,
}: ArtisanPageProps): Promise<Metadata> {
    const { id } = await params;
    const artisan = await getArtisanById(id);

    if (!artisan) {
        return {
            title: "Artisan Not Found | SkillFinder",
            robots: { index: false, follow: false },
        };
    }

    const displayName =
        artisan.isBusiness && artisan.businessName
            ? artisan.businessName
            : artisan.name;
    const title = `${displayName} — ${artisan.trade} in ${artisan.suburb}, ${artisan.city}`;
    const description =
        artisan.bio?.slice(0, 155) ||
        `Hire ${displayName}, a trusted local ${artisan.trade.toLowerCase()} in ${artisan.suburb}, ${artisan.city} for big projects and small home repairs on SkillFinder.`;

    return {
        title,
        description,
        alternates: {
            canonical: `${SITE_URL}/artisans/${artisan.id}`,
        },
        openGraph: {
            title,
            description,
            url: `${SITE_URL}/artisans/${artisan.id}`,
            type: "profile",
            images: artisan.coverImageUrl
                ? [{ url: artisan.coverImageUrl, alt: displayName }]
                : undefined,
        },
    };
}

export default async function ArtisanShowcasePage({
    params,
}: ArtisanPageProps) {
    const { id } = await params;

    const [artisan, portfolio] = await Promise.all([
        getArtisanById(id),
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
            .where(eq(portfolioItems.artisanId, id))
            .orderBy(desc(portfolioItems.id)),
    ]);

    if (!artisan) {
        notFound();
    }

    const displayName =
        artisan.isBusiness && artisan.businessName
            ? artisan.businessName
            : artisan.name;
    const coverFallback = getTradeCoverPlaceholder(artisan.trade);

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "HomeAndConstructionBusiness",
        name: displayName,
        description:
            artisan.bio ||
            `${displayName} provides ${artisan.trade} services in ${artisan.suburb}, ${artisan.city}.`,
        areaServed: `${artisan.suburb}, ${artisan.city}`,
        url: `${SITE_URL}/artisans/${artisan.id}`,
        ...(artisan.avgRating > 0
            ? {
                  aggregateRating: {
                      "@type": "AggregateRating",
                      ratingValue: artisan.avgRating,
                      reviewCount: Math.max(artisan.completedJobs, 1),
                  },
              }
            : {}),
    };

    return (
        <main className="min-h-screen bg-linen text-charcoal pb-16">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />

            {/* Top Back Bar */}
            <div className="max-w-4xl mx-auto px-4 pt-6 pb-3">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-olive hover:underline"
                >
                    ← Back to Artisans
                </Link>
            </div>

            {/* Hero Profile Card with Cover Banner */}
            <section className="max-w-4xl mx-auto px-4">
                <div className="bg-white border border-olive/15 rounded-2xl shadow-sm overflow-hidden">
                    {/* Background Cover Image */}
                    <div className="relative h-44 sm:h-56 w-full bg-olive/80">
                        <ImageWithFallback
                            src={artisan.coverImageUrl}
                            fallbackSrc={coverFallback}
                            alt={`${artisan.trade} work`}
                            className="h-full w-full"
                            priority
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/65 via-charcoal/10 to-transparent" />
                    </div>

                    {/* Profile Info Overlay */}
                    <div className="px-6 pb-6">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14">
                            <div className="flex items-end gap-4">
                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-4 border-white bg-sage shadow-md overflow-hidden flex items-center justify-center shrink-0">
                                    <ImageWithFallback
                                        src={artisan.avatarUrl}
                                        fallbackSrc={coverFallback}
                                        alt={displayName}
                                        className="h-full w-full"
                                    />
                                </div>

                                <div className="pb-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-olive bg-sage px-2.5 py-0.5 rounded-full">
                                            {artisan.trade}
                                        </span>
                                        {artisan.isBusiness && (
                                            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#9A631E] bg-[#C88A3B]/15 px-2.5 py-0.5 rounded-full">
                                                Business Profile
                                            </span>
                                        )}
                                    </div>
                                    <h1 className="font-serif text-2xl sm:text-3xl font-bold mt-1">
                                        {displayName}
                                    </h1>
                                    <p className="text-xs sm:text-sm text-charcoal/70">
                                        {artisan.suburb}, {artisan.city}
                                        {artisan.isBusiness &&
                                        artisan.businessName
                                            ? ` • Contact: ${artisan.name}`
                                            : ""}
                                    </p>
                                </div>
                            </div>

                            <div className="pt-2 sm:pt-0">
                                <SendOfferModal
                                    artisanId={artisan.id}
                                    artisanName={displayName}
                                    artisanTrade={artisan.trade}
                                    defaultCity={artisan.city}
                                    defaultSuburb={artisan.suburb}
                                />
                            </div>
                        </div>

                        {/* Business Details Strip */}
                        {artisan.isBusiness && (
                            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-sage/35 border border-olive/15 px-4 py-3 text-xs text-charcoal/85">
                                <span className="font-semibold text-olive">
                                    Team Size: {artisan.defaultTeamSize}{" "}
                                    {artisan.defaultTeamSize === 1
                                        ? "person"
                                        : "people"}
                                </span>
                                {artisan.registrationNumber && (
                                    <span>
                                        • Reg No: {artisan.registrationNumber}
                                    </span>
                                )}
                            </div>
                        )}

                        {/* Stats Row */}
                        <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-olive/10 text-center sm:text-left">
                            <div className="bg-linen/60 rounded-xl p-3">
                                <p className="text-[11px] uppercase tracking-wider text-charcoal/60 font-medium">
                                    Rating
                                </p>
                                <p className="text-lg font-bold text-[#C88A3B] mt-0.5">
                                    {artisan.avgRating > 0
                                        ? `★ ${artisan.avgRating.toFixed(1)}`
                                        : "★ New"}
                                </p>
                            </div>

                            <div className="bg-linen/60 rounded-xl p-3">
                                <p className="text-[11px] uppercase tracking-wider text-charcoal/60 font-medium">
                                    Jobs Done
                                </p>
                                <p className="text-lg font-bold text-olive mt-0.5">
                                    {artisan.completedJobs}
                                </p>
                            </div>

                            <div className="bg-linen/60 rounded-xl p-3">
                                <p className="text-[11px] uppercase tracking-wider text-charcoal/60 font-medium">
                                    Showcase
                                </p>
                                <p className="text-lg font-bold text-charcoal mt-0.5">
                                    {portfolio.length}{" "}
                                    <span className="text-xs font-normal text-charcoal/60">
                                        {portfolio.length === 1
                                            ? "project"
                                            : "projects"}
                                    </span>
                                </p>
                            </div>
                        </div>

                        {/* Bio & Qualifications */}
                        <div className="mt-6 space-y-5">
                            <div>
                                <h2 className="font-serif text-lg font-bold">
                                    About
                                </h2>
                                <p className="text-sm text-charcoal/80 leading-relaxed mt-1.5">
                                    {artisan.bio ||
                                        `${displayName} is a local ${artisan.trade.toLowerCase()} serving ${artisan.suburb}, ${artisan.city}. Send a direct offer to discuss your job and get a quote.`}
                                </p>
                            </div>

                            {artisan.qualifications && (
                                <div className="bg-sage/40 border border-olive/15 rounded-xl p-4">
                                    <h2 className="font-serif text-sm font-bold text-olive uppercase tracking-wider">
                                        Qualifications &amp; Certifications
                                    </h2>
                                    <p className="text-sm text-charcoal/85 mt-1">
                                        {artisan.qualifications}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* Before & After Work Gallery */}
            <section className="max-w-4xl mx-auto px-4 mt-10 space-y-5">
                <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl sm:text-2xl font-bold">
                        Before &amp; After Work
                    </h2>
                    <span className="text-xs text-charcoal/60">
                        {portfolio.length}{" "}
                        {portfolio.length === 1 ? "item" : "items"}
                    </span>
                </div>

                {portfolio.length === 0 ? (
                    <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center text-sm text-charcoal/65">
                        {displayName} hasn&apos;t uploaded any before &amp;
                        after projects yet.
                    </div>
                ) : (
                    <div className="space-y-6">
                        {portfolio.map((item) => (
                            <div
                                key={item.id}
                                className="bg-white border border-olive/15 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
                            >
                                <div>
                                    <h3 className="font-serif text-lg font-bold">
                                        {item.title}
                                    </h3>
                                    {item.description && (
                                        <p className="text-sm text-charcoal/75 mt-1">
                                            {item.description}
                                        </p>
                                    )}
                                </div>

                                {(item.beforeImageUrl ||
                                    item.afterImageUrl) && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {item.beforeImageUrl && (
                                            <div className="space-y-1.5">
                                                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-linen text-charcoal/75 px-2.5 py-0.5 rounded-full">
                                                    Before
                                                </span>
                                                <ImageWithFallback
                                                    src={item.beforeImageUrl}
                                                    fallbackSrc={coverFallback}
                                                    alt={`${item.title} before`}
                                                    className="h-56 w-full rounded-xl border border-olive/15"
                                                />
                                            </div>
                                        )}

                                        {item.afterImageUrl && (
                                            <div className="space-y-1.5">
                                                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-sage text-olive px-2.5 py-0.5 rounded-full">
                                                    After
                                                </span>
                                                <ImageWithFallback
                                                    src={item.afterImageUrl}
                                                    fallbackSrc={coverFallback}
                                                    alt={`${item.title} after`}
                                                    className="h-56 w-full rounded-xl border border-olive/15"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                {item.videoUrl && (
                                    <div className="space-y-1.5">
                                        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-[#C88A3B]/15 text-[#C88A3B] px-2.5 py-0.5 rounded-full">
                                            Before &amp; After Video
                                        </span>
                                        <video
                                            src={item.videoUrl}
                                            controls
                                            className="w-full max-h-80 rounded-xl border border-olive/15 bg-charcoal/5"
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}
