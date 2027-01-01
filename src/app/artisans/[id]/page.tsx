import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { users, artisanProfiles, portfolioItems } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import SendOfferModal from "@/components/SendOfferModal";
import { getTradeCoverPlaceholder } from "@/lib/placeholders";
import ImageWithFallback from "@/components/ImageWithFallback";
import UserAvatarWithStatus, {
    OnlineStatusPill,
} from "@/components/UserAvatarWithStatus";
import VerifiedBadge from "@/components/VerifiedBadge";
import RevealOnScroll from "@/components/RevealOnScroll";
import { parseAdditionalTrades } from "@/lib/validation";

export const dynamic = "force-dynamic";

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
            lastSeenAt: users.lastSeenAt,
            trade: artisanProfiles.trade,
            additionalTrades: artisanProfiles.additionalTrades,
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
            isVerified: artisanProfiles.isVerified,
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
        `Hire ${displayName}, a local ${artisan.trade.toLowerCase()} in ${artisan.suburb}, ${artisan.city} on SkillFinder.`;

    return {
        title,
        description,
        alternates: { canonical: `${SITE_URL}/artisans/${artisan.id}` },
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

    if (!artisan) notFound();

    const displayName =
        artisan.isBusiness && artisan.businessName
            ? artisan.businessName
            : artisan.name;
    const extraTrades = parseAdditionalTrades(artisan.additionalTrades);
    const coverFallback = getTradeCoverPlaceholder(artisan.trade);

    return (
        <main className="min-h-screen bg-linen text-charcoal pb-16">
            <div className="max-w-4xl mx-auto px-4 pt-6 pb-3">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-olive hover:underline"
                >
                    ← Back to Artisans
                </Link>
            </div>

            <section className="max-w-4xl mx-auto px-4">
                <div className="bg-white border border-olive/15 rounded-2xl shadow-sm overflow-hidden">
                    <div className="relative h-44 sm:h-60 w-full bg-olive/80 overflow-hidden">
                        <div className="absolute inset-0">
                            <ImageWithFallback
                                src={artisan.coverImageUrl}
                                fallbackSrc={coverFallback}
                                alt={`${artisan.trade} work`}
                                className="h-full w-full"
                                priority
                            />
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-charcoal/15 to-transparent" />
                    </div>

                    <div className="px-5 sm:px-6 pb-6">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
                            <div className="flex items-end gap-3.5 sm:gap-4 min-w-0">
                                <div className="rounded-full bg-white p-1.5 shadow-md shrink-0">
                                    <UserAvatarWithStatus
                                        src={artisan.avatarUrl}
                                        name={displayName}
                                        lastSeenAt={artisan.lastSeenAt}
                                        size="lg"
                                    />
                                </div>

                                <div className="pb-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-olive bg-sage px-2.5 py-0.5 rounded-full">
                                            {artisan.trade}
                                        </span>
                                        {artisan.isVerified ? (
                                            <VerifiedBadge size="sm" />
                                        ) : (
                                            <span className="inline-block text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
                                                Pending Verification
                                            </span>
                                        )}
                                        {artisan.isBusiness && (
                                            <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-[#9A631E] bg-[#C88A3B]/15 px-2.5 py-0.5 rounded-full">
                                                Business
                                            </span>
                                        )}
                                    </div>
                                    <h1 className="font-serif text-xl sm:text-3xl font-bold mt-1 break-words">
                                        {displayName}
                                    </h1>
                                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-charcoal/70 mt-0.5">
                                        <span>
                                            {artisan.suburb}, {artisan.city}
                                        </span>
                                        <OnlineStatusPill
                                            lastSeenAt={artisan.lastSeenAt}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-1 sm:pt-0 w-full sm:w-auto">
                                <SendOfferModal
                                    artisanId={artisan.id}
                                    artisanName={displayName}
                                    artisanTrade={artisan.trade}
                                    additionalTrades={extraTrades}
                                    defaultCity={artisan.city}
                                    defaultSuburb={artisan.suburb}
                                    isVerified={artisan.isVerified}
                                />
                            </div>
                        </div>

                        {/* Additional Trades List */}
                        {extraTrades.length > 0 && (
                            <div className="mt-5 flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-charcoal/70 mr-1">
                                    Also offers:
                                </span>
                                {extraTrades.map((skill) => (
                                    <span
                                        key={skill}
                                        className="text-xs font-medium text-olive bg-linen border border-olive/15 px-2.5 py-0.5 rounded-full"
                                    >
                                        {skill}
                                    </span>
                                ))}
                            </div>
                        )}

                        {artisan.isBusiness && (
                            <div className="mt-6 rounded-2xl bg-sage/35 border border-olive/15 p-4 sm:p-5 space-y-3">
                                <h2 className="font-serif text-sm font-bold uppercase tracking-wider text-olive">
                                    Business Profile Details
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                    <div className="bg-white/85 rounded-xl p-3 border border-olive/10">
                                        <p className="text-[10px] uppercase tracking-wider text-charcoal/55 font-semibold">
                                            Business Name
                                        </p>
                                        <p className="font-semibold text-charcoal mt-0.5">
                                            {displayName}
                                        </p>
                                    </div>
                                    <div className="bg-white/85 rounded-xl p-3 border border-olive/10">
                                        <p className="text-[10px] uppercase tracking-wider text-charcoal/55 font-semibold">
                                            Lead Contact
                                        </p>
                                        <p className="font-semibold text-charcoal mt-0.5">
                                            {artisan.name}
                                        </p>
                                    </div>
                                    <div className="bg-white/85 rounded-xl p-3 border border-olive/10">
                                        <p className="text-[10px] uppercase tracking-wider text-charcoal/55 font-semibold">
                                            Usual Team Size
                                        </p>
                                        <p className="font-semibold text-olive mt-0.5">
                                            {artisan.defaultTeamSize}{" "}
                                            {artisan.defaultTeamSize === 1
                                                ? "person"
                                                : "people"}
                                        </p>
                                    </div>
                                    <div className="bg-white/85 rounded-xl p-3 border border-olive/10">
                                        <p className="text-[10px] uppercase tracking-wider text-charcoal/55 font-semibold">
                                            Registration No.
                                        </p>
                                        <p className="font-semibold text-charcoal mt-0.5">
                                            {artisan.registrationNumber ||
                                                "Local Trade Business"}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mt-6 pt-5 border-t border-olive/10 text-center sm:text-left">
                            <div className="bg-linen/60 rounded-xl p-3">
                                <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-charcoal/60 font-medium">
                                    Rating
                                </p>
                                <p className="text-base sm:text-lg font-bold text-[#C88A3B] mt-0.5">
                                    {artisan.avgRating > 0
                                        ? `★ ${artisan.avgRating.toFixed(1)}`
                                        : "★ New"}
                                </p>
                            </div>
                            <div className="bg-linen/60 rounded-xl p-3">
                                <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-charcoal/60 font-medium">
                                    Jobs Done
                                </p>
                                <p className="text-base sm:text-lg font-bold text-olive mt-0.5">
                                    {artisan.completedJobs}
                                </p>
                            </div>
                            <div className="bg-linen/60 rounded-xl p-3">
                                <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-charcoal/60 font-medium">
                                    Projects
                                </p>
                                <p className="text-base sm:text-lg font-bold text-charcoal mt-0.5">
                                    {portfolio.length}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 space-y-5">
                            <div>
                                <h2 className="font-serif text-lg font-bold">
                                    About
                                </h2>
                                <p className="text-sm text-charcoal/80 leading-relaxed mt-1.5 whitespace-pre-line">
                                    {artisan.bio ||
                                        `${displayName} provides ${artisan.trade.toLowerCase()} services in ${artisan.suburb}, ${artisan.city}.`}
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

            <section className="max-w-4xl mx-auto px-4 mt-10 space-y-5">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-xl sm:text-2xl font-bold">
                        Before &amp; After Work Gallery
                    </h2>
                    <span className="text-xs font-semibold text-olive bg-sage px-2.5 py-1 rounded-full shrink-0">
                        {portfolio.length}{" "}
                        {portfolio.length === 1 ? "project" : "projects"}
                    </span>
                </div>

                {portfolio.length === 0 ? (
                    <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center text-sm text-charcoal/65">
                        {displayName} hasn&apos;t uploaded any before &amp;
                        after projects yet.
                    </div>
                ) : (
                    <div className="space-y-6">
                        {portfolio.map((item, idx) => (
                            <RevealOnScroll
                                key={item.id}
                                delayMs={Math.min(idx * 70, 210)}
                            >
                                <div className="bg-white border border-olive/15 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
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
                                                    <img
                                                        src={
                                                            item.beforeImageUrl
                                                        }
                                                        alt={`${item.title} before`}
                                                        className="h-56 sm:h-60 w-full object-cover rounded-xl border border-olive/15"
                                                    />
                                                </div>
                                            )}
                                            {item.afterImageUrl && (
                                                <div className="space-y-1.5">
                                                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-sage text-olive px-2.5 py-0.5 rounded-full">
                                                        After
                                                    </span>
                                                    <img
                                                        src={item.afterImageUrl}
                                                        alt={`${item.title} after`}
                                                        className="h-56 sm:h-60 w-full object-cover rounded-xl border border-olive/15"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {item.videoUrl && (
                                        <video
                                            src={item.videoUrl}
                                            controls
                                            className="w-full max-h-80 rounded-xl border border-olive/15 bg-charcoal/5"
                                        />
                                    )}
                                </div>
                            </RevealOnScroll>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}
