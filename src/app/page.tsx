import Link from "next/link";
import { db } from "@/db";
import { users, artisanProfiles, jobs } from "@/db/schema";
import { eq, ilike, and, or, desc, isNull } from "drizzle-orm";
import CustomerLocationSync from "@/components/CustomerLocationSync";
import ImageWithFallback from "@/components/ImageWithFallback";
import UserAvatarWithStatus, {
    OnlineStatusPill,
} from "@/components/UserAvatarWithStatus";
import RevealOnScroll from "@/components/RevealOnScroll";
import { getTradeCoverPlaceholder } from "@/lib/placeholders";
import { STANDARD_TRADES, SMALL_JOB_CATEGORIES } from "@/lib/trades";

export const dynamic = "force-dynamic";

interface HomeProps {
    searchParams: Promise<{
        city?: string;
        trade?: string;
        q?: string;
        type?: string;
        show?: string;
    }>;
}

interface ArtisanCardData {
    id: string;
    name: string;
    trade: string;
    city: string;
    suburb: string;
    avgRating: number;
    completedJobs: number;
    avatarUrl: string | null;
    lastSeenAt: Date | null;
    coverImageUrl: string | null;
    isBusiness: boolean;
    businessName: string | null;
    defaultTeamSize: number;
}

function ArtisanCard({ artisan }: { artisan: ArtisanCardData }) {
    const displayName =
        artisan.isBusiness && artisan.businessName
            ? artisan.businessName
            : artisan.name;

    return (
        <Link
            href={`/artisans/${artisan.id}`}
            className="group bg-white border border-olive/15 hover:border-olive/45 hover:shadow-md rounded-2xl p-5 shadow-sm transition-all duration-300 flex flex-col justify-between space-y-4 h-full"
        >
            <div className="space-y-4">
                <div className="relative">
                    <ImageWithFallback
                        src={artisan.coverImageUrl || artisan.avatarUrl}
                        fallbackSrc={getTradeCoverPlaceholder(artisan.trade)}
                        alt={`${artisan.trade} work by ${displayName}`}
                        className="aspect-[16/10] w-full rounded-xl"
                    />
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                        {artisan.isBusiness ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-white/95 text-[#9A631E] px-2.5 py-1 rounded-full shadow-xs">
                                Business • Team of {artisan.defaultTeamSize}
                            </span>
                        ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-white/95 text-olive px-2.5 py-1 rounded-full shadow-xs">
                                Solo Artisan
                            </span>
                        )}
                        <OnlineStatusPill lastSeenAt={artisan.lastSeenAt} />
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                            <UserAvatarWithStatus
                                src={artisan.avatarUrl}
                                name={displayName}
                                lastSeenAt={artisan.lastSeenAt}
                                size="sm"
                            />
                            <div className="min-w-0">
                                <h3 className="font-serif font-semibold text-base group-hover:text-olive transition truncate">
                                    {displayName}
                                </h3>
                                <p className="text-xs font-medium text-olive bg-sage/70 inline-block px-2.5 py-0.5 rounded-full mt-1">
                                    {artisan.trade}
                                </p>
                            </div>
                        </div>
                        <div className="text-right shrink-0">
                            <span className="text-sm font-semibold text-[#C88A3B] block">
                                {artisan.avgRating > 0
                                    ? `★ ${artisan.avgRating.toFixed(1)}`
                                    : "New"}
                            </span>
                            <span className="text-[11px] text-charcoal/55">
                                {artisan.completedJobs}{" "}
                                {artisan.completedJobs === 1 ? "job" : "jobs"}
                            </span>
                        </div>
                    </div>

                    <p className="text-xs sm:text-sm text-charcoal/70 pt-0.5">
                        {artisan.suburb}, {artisan.city}
                    </p>
                </div>
            </div>

            <div className="pt-3 border-t border-olive/10">
                <span className="w-full inline-flex items-center justify-center min-h-[38px] rounded-xl bg-sage/60 group-hover:bg-olive text-olive group-hover:text-white text-xs font-semibold transition">
                    View Full Profile &amp; Gallery →
                </span>
            </div>
        </Link>
    );
}

export default async function HomePage({ searchParams }: HomeProps) {
    const params = await searchParams;
    const cityFilter = params.city?.trim() || "";
    const queryFilter = params.q?.trim() || "";
    const typeFilter =
        params.type === "business" || params.type === "artisan"
            ? params.type
            : "all";
    const showAll = params.show === "all";
    const tradeFilter =
        params.trade && params.trade !== "All Trades" ? params.trade : "";

    const artisanConditions = [];
    if (cityFilter) {
        artisanConditions.push(
            or(
                ilike(artisanProfiles.city, `%${cityFilter}%`),
                ilike(artisanProfiles.suburb, `%${cityFilter}%`),
            ),
        );
    }
    if (tradeFilter) {
        artisanConditions.push(eq(artisanProfiles.trade, tradeFilter));
    }
    if (typeFilter === "business") {
        artisanConditions.push(eq(artisanProfiles.isBusiness, true));
    } else if (typeFilter === "artisan") {
        artisanConditions.push(eq(artisanProfiles.isBusiness, false));
    }
    if (queryFilter) {
        artisanConditions.push(
            or(
                ilike(users.name, `%${queryFilter}%`),
                ilike(artisanProfiles.businessName, `%${queryFilter}%`),
                ilike(artisanProfiles.trade, `%${queryFilter}%`),
                ilike(artisanProfiles.bio, `%${queryFilter}%`),
            ),
        );
    }

    const filteredJobConditions = [
        eq(jobs.status, "open"),
        isNull(jobs.assignedArtisanId),
    ];
    if (cityFilter) {
        filteredJobConditions.push(
            or(
                ilike(jobs.city, `%${cityFilter}%`),
                ilike(jobs.suburb, `%${cityFilter}%`),
            )!,
        );
    }
    if (tradeFilter) {
        filteredJobConditions.push(eq(jobs.trade, tradeFilter));
    }
    if (queryFilter) {
        filteredJobConditions.push(
            or(
                ilike(jobs.title, `%${queryFilter}%`),
                ilike(jobs.description, `%${queryFilter}%`),
                ilike(jobs.trade, `%${queryFilter}%`),
            )!,
        );
    }

    const artisanSelect = {
        id: users.id,
        name: users.name,
        trade: artisanProfiles.trade,
        city: artisanProfiles.city,
        suburb: artisanProfiles.suburb,
        avgRating: artisanProfiles.avgRating,
        completedJobs: artisanProfiles.completedJobs,
        avatarUrl: users.avatarUrl,
        lastSeenAt: users.lastSeenAt,
        coverImageUrl: artisanProfiles.coverImageUrl,
        isBusiness: artisanProfiles.isBusiness,
        businessName: artisanProfiles.businessName,
        defaultTeamSize: artisanProfiles.defaultTeamSize,
    };

    const openJobSelect = {
        id: jobs.id,
        title: jobs.title,
        description: jobs.description,
        trade: jobs.trade,
        isSmallJob: jobs.isSmallJob,
        budget: jobs.budget,
        city: jobs.city,
        suburb: jobs.suburb,
        customerName: users.name,
        customerAvatarUrl: users.avatarUrl,
        customerLastSeenAt: users.lastSeenAt,
    };

    const [
        localArtisans,
        topGlobalArtisans,
        filteredOpenJobs,
        allRecentOpenJobs,
    ] = await Promise.all([
        db
            .select(artisanSelect)
            .from(artisanProfiles)
            .innerJoin(users, eq(artisanProfiles.userId, users.id))
            .where(
                artisanConditions.length > 0
                    ? and(...artisanConditions)
                    : undefined,
            )
            .orderBy(
                desc(artisanProfiles.avgRating),
                desc(artisanProfiles.completedJobs),
            ),
        db
            .select(artisanSelect)
            .from(artisanProfiles)
            .innerJoin(users, eq(artisanProfiles.userId, users.id))
            .orderBy(
                desc(artisanProfiles.avgRating),
                desc(artisanProfiles.completedJobs),
            )
            .limit(6),
        db
            .select(openJobSelect)
            .from(jobs)
            .innerJoin(users, eq(jobs.customerId, users.id))
            .where(and(...filteredJobConditions))
            .orderBy(desc(jobs.id))
            .limit(9),
        db
            .select(openJobSelect)
            .from(jobs)
            .innerJoin(users, eq(jobs.customerId, users.id))
            .where(and(eq(jobs.status, "open"), isNull(jobs.assignedArtisanId)))
            .orderBy(desc(jobs.id))
            .limit(9),
    ]);

    const displayedOpenJobs =
        filteredOpenJobs.length > 0 ? filteredOpenJobs : allRecentOpenJobs;
    const showingFallbackJobs =
        filteredOpenJobs.length === 0 && allRecentOpenJobs.length > 0;

    const hasActiveFilter = Boolean(
        cityFilter || tradeFilter || queryFilter || typeFilter !== "all",
    );

    const buildTypeHref = (nextType: "all" | "artisan" | "business") => {
        const sp = new URLSearchParams();
        if (cityFilter) sp.set("city", cityFilter);
        if (tradeFilter) sp.set("trade", tradeFilter);
        if (queryFilter) sp.set("q", queryFilter);
        if (nextType !== "all") sp.set("type", nextType);
        if (showAll || !cityFilter) sp.set("show", "all");
        const qs = sp.toString();
        return qs ? `/?${qs}#artisans` : "/#artisans";
    };

    return (
        <main className="min-h-screen bg-linen text-charcoal">
            <CustomerLocationSync
                hasCityFilter={Boolean(cityFilter)}
                hasTradeFilter={Boolean(tradeFilter)}
                hasSearchQuery={Boolean(queryFilter)}
                showAll={showAll}
            />

            {/* Hero Section */}
            <section className="max-w-5xl mx-auto px-4 pt-10 pb-6 space-y-5">
                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                    Trusted Local Artisans &amp; Trade Businesses
                </span>

                <div className="max-w-2xl space-y-2">
                    <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                        {cityFilter
                            ? `Trusted artisans & businesses in ${cityFilter}.`
                            : "Find top-rated artisans & businesses in your area."}
                    </h1>
                    <p className="text-charcoal/75 text-sm sm:text-base leading-relaxed">
                        Browse verified solo artisans and registered trade
                        businesses near you, check who is online right now, view
                        real before-and-after proof, and connect directly on
                        WhatsApp.
                    </p>
                </div>

                <div className="flex flex-wrap gap-3">
                    <Link
                        href="/post-job"
                        className="inline-flex items-center justify-center min-h-[44px] bg-olive hover:bg-olive-dark text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition shadow-xs"
                    >
                        + Post a Job
                    </Link>
                    <a
                        href="#artisans"
                        className="inline-flex items-center justify-center min-h-[44px] bg-white hover:bg-sage/40 border border-olive/20 text-charcoal font-medium px-5 py-2.5 rounded-xl text-sm transition"
                    >
                        Browse Profiles
                    </a>
                    <a
                        href="#open-jobs"
                        className="inline-flex items-center justify-center min-h-[44px] bg-white hover:bg-sage/40 border border-olive/20 text-olive font-semibold px-5 py-2.5 rounded-xl text-sm transition"
                    >
                        Posted Jobs ({displayedOpenJobs.length})
                    </a>
                </div>
            </section>

            {/* Search & Quick Profile-Type Filter Bar */}
            <section
                id="artisans"
                className="max-w-5xl mx-auto px-4 py-5 space-y-3"
            >
                <form
                    method="GET"
                    action="/"
                    className="bg-white border border-olive/15 rounded-2xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                    {typeFilter !== "all" && (
                        <input type="hidden" name="type" value={typeFilter} />
                    )}

                    <input
                        type="text"
                        name="q"
                        defaultValue={queryFilter}
                        placeholder="Search name, business or keyword..."
                        className="min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                    />

                    <input
                        type="text"
                        name="city"
                        defaultValue={cityFilter}
                        placeholder="City or suburb (e.g. Polokwane)"
                        className="min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                    />

                    <select
                        name="trade"
                        defaultValue={tradeFilter || "All Trades"}
                        className="min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                    >
                        <option value="All Trades">
                            All Trades &amp; Small Jobs
                        </option>
                        <optgroup label="Standard Trades">
                            {STANDARD_TRADES.map((t) => (
                                <option key={t} value={t}>
                                    {t}
                                </option>
                            ))}
                        </optgroup>
                        <optgroup label="Small & Quick Fixes">
                            {SMALL_JOB_CATEGORIES.map((t) => (
                                <option key={t} value={t}>
                                    {t}
                                </option>
                            ))}
                        </optgroup>
                    </select>

                    <div className="flex gap-2">
                        <button
                            type="submit"
                            className="flex-1 min-h-[44px] bg-olive hover:bg-olive-dark text-white font-semibold py-2.5 rounded-xl text-sm transition"
                        >
                            Search
                        </button>
                        {hasActiveFilter && (
                            <Link
                                href="/?show=all"
                                className="px-4 min-h-[44px] rounded-xl border border-olive/20 text-sm text-charcoal/70 hover:bg-sage/40 transition flex items-center"
                            >
                                All
                            </Link>
                        )}
                    </div>
                </form>

                {/* Quick Filter Tabs for Customers */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-charcoal/65 mr-1">
                        Show:
                    </span>
                    {(
                        [
                            { id: "all", label: "All Artisans & Businesses" },
                            { id: "artisan", label: "Solo Artisans" },
                            { id: "business", label: "Trade Businesses" },
                        ] as const
                    ).map((tab) => (
                        <Link
                            key={tab.id}
                            href={buildTypeHref(tab.id)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition border ${
                                typeFilter === tab.id
                                    ? "bg-olive text-white border-olive shadow-xs"
                                    : "bg-white text-charcoal/80 border-olive/20 hover:bg-sage/60 hover:text-olive"
                            }`}
                        >
                            {tab.label}
                        </Link>
                    ))}
                </div>
            </section>

            {/* 1. ARTISANS & BUSINESSES IN YOUR AREA FIRST */}
            <section className="max-w-5xl mx-auto px-4 pb-10">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="font-serif text-xl font-bold">
                        {cityFilter
                            ? `Artisans & Businesses in ${cityFilter} (${localArtisans.length})`
                            : `Available Artisans & Businesses (${localArtisans.length})`}
                    </h2>
                    {cityFilter && (
                        <span className="text-xs font-semibold text-olive bg-sage px-2.5 py-1 rounded-full">
                            In Your Area
                        </span>
                    )}
                </div>

                {localArtisans.length === 0 ? (
                    <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-2">
                        <p className="font-medium text-charcoal">
                            No artisans or businesses matched this filter yet.
                        </p>
                        <p className="text-sm text-charcoal/65">
                            Try{" "}
                            <Link
                                href="/?show=all"
                                className="text-olive underline font-medium"
                            >
                                viewing all areas
                            </Link>{" "}
                            or post a job on the{" "}
                            <Link
                                href="/post-job"
                                className="text-olive underline font-medium"
                            >
                                job board
                            </Link>
                            .
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {localArtisans.map((artisan, idx) => (
                            <RevealOnScroll
                                key={`local-${artisan.id}`}
                                delayMs={Math.min(idx * 60, 240)}
                            >
                                <ArtisanCard artisan={artisan} />
                            </RevealOnScroll>
                        ))}
                    </div>
                )}
            </section>

            {/* 2. OPEN CUSTOMER JOBS POSTED (Always Visible on Home for Artisans & Businesses) */}
            <section id="open-jobs" className="max-w-5xl mx-auto px-4 pb-12">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                        <h2 className="font-serif text-xl font-bold">
                            {cityFilter && !showingFallbackJobs
                                ? `Open Customer Jobs in ${cityFilter} (${displayedOpenJobs.length})`
                                : `Latest Open Customer Jobs (${displayedOpenJobs.length})`}
                        </h2>
                        <p className="text-xs text-charcoal/65 mt-0.5">
                            Are you an artisan or trade business? Open My Jobs
                            to accept posted work and confirm your arrival crew.
                        </p>
                    </div>
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center justify-center min-h-[38px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                    >
                        Open My Jobs →
                    </Link>
                </div>

                {displayedOpenJobs.length === 0 ? (
                    <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-2">
                        <p className="font-medium text-charcoal">
                            No open customer jobs posted right now.
                        </p>
                        <p className="text-sm text-charcoal/65">
                            Need a repair or installation?{" "}
                            <Link
                                href="/post-job"
                                className="text-olive underline font-medium"
                            >
                                Post a job here
                            </Link>{" "}
                            so local artisans can accept it.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {displayedOpenJobs.map((job, idx) => (
                            <RevealOnScroll
                                key={job.id}
                                delayMs={Math.min(idx * 60, 240)}
                            >
                                <div className="bg-white border border-olive/15 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-3 h-full">
                                    <div className="space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="inline-block text-[11px] font-semibold uppercase text-olive bg-sage px-2.5 py-0.5 rounded-full">
                                                    {job.trade}
                                                </span>
                                                {job.isSmallJob && (
                                                    <span className="inline-block text-[11px] font-semibold uppercase text-[#9A631E] bg-[#C88A3B]/15 px-2.5 py-0.5 rounded-full">
                                                        Small Job
                                                    </span>
                                                )}
                                            </div>
                                            <OnlineStatusPill
                                                lastSeenAt={
                                                    job.customerLastSeenAt
                                                }
                                            />
                                        </div>

                                        <h3 className="font-serif font-semibold text-base">
                                            {job.title}
                                        </h3>

                                        <p className="text-xs text-charcoal/75 line-clamp-2">
                                            {job.description}
                                        </p>

                                        <div className="flex items-center gap-2.5 pt-1">
                                            <UserAvatarWithStatus
                                                src={job.customerAvatarUrl}
                                                name={job.customerName}
                                                lastSeenAt={
                                                    job.customerLastSeenAt
                                                }
                                                size="sm"
                                            />
                                            <div className="text-xs text-charcoal/70 leading-snug">
                                                <p className="font-medium text-charcoal">
                                                    {job.customerName}
                                                </p>
                                                <p>
                                                    {job.suburb}, {job.city}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-3 border-t border-olive/10 flex items-center justify-between">
                                        <span className="text-sm font-semibold text-olive">
                                            R{job.budget ?? 0}
                                        </span>
                                        <Link
                                            href="/dashboard"
                                            className="text-xs font-semibold text-olive hover:underline"
                                        >
                                            Accept in My Jobs →
                                        </Link>
                                    </div>
                                </div>
                            </RevealOnScroll>
                        ))}
                    </div>
                )}
            </section>

            {/* 3. TOP RATED ON SKILLFINDER */}
            {topGlobalArtisans.length > 0 && (
                <section className="max-w-5xl mx-auto px-4 pb-12">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="font-serif text-xl font-bold">
                            Top Rated on SkillFinder
                        </h2>
                        <span className="text-xs font-semibold text-[#C88A3B] bg-[#C88A3B]/15 px-2.5 py-1 rounded-full">
                            App-Wide Leaders
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {topGlobalArtisans.map((artisan, idx) => (
                            <RevealOnScroll
                                key={`top-${artisan.id}`}
                                delayMs={Math.min(idx * 60, 240)}
                            >
                                <ArtisanCard artisan={artisan} />
                            </RevealOnScroll>
                        ))}
                    </div>
                </section>
            )}

            {/* 4. HOW SKILLFINDER WORKS */}
            <section
                id="how-it-works"
                className="bg-white border-y border-olive/15 py-12 px-4"
            >
                <div className="max-w-5xl mx-auto space-y-8">
                    <RevealOnScroll>
                        <div className="text-center max-w-xl mx-auto">
                            <span className="text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                                Simple, Safe &amp; Private
                            </span>
                            <h2 className="font-serif text-2xl font-bold mt-3">
                                How SkillFinder Works
                            </h2>
                            <p className="text-xs sm:text-sm text-charcoal/70 mt-1.5">
                                Built for South African households, solo
                                artisans, and growing trade businesses.
                            </p>
                        </div>
                    </RevealOnScroll>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        <RevealOnScroll delayMs={0}>
                            <div className="bg-linen/60 border border-olive/10 rounded-2xl p-5 space-y-2 h-full">
                                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-olive text-white text-xs font-bold">
                                    1
                                </span>
                                <h3 className="font-serif font-bold text-base">
                                    Post or Pick a Local Pro
                                </h3>
                                <p className="text-xs text-charcoal/75 leading-relaxed">
                                    Browse top-rated local artisans and trade
                                    businesses, or post a public job—big or
                                    small—with a photo or short video.
                                </p>
                            </div>
                        </RevealOnScroll>

                        <RevealOnScroll delayMs={80}>
                            <div className="bg-linen/60 border border-olive/10 rounded-2xl p-5 space-y-2 h-full">
                                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-olive text-white text-xs font-bold">
                                    2
                                </span>
                                <h3 className="font-serif font-bold text-base">
                                    Confirm Crew &amp; Chat on WhatsApp
                                </h3>
                                <p className="text-xs text-charcoal/75 leading-relaxed">
                                    Phone numbers stay private until acceptance.
                                    Pros confirm how many people are coming for
                                    safety, then both sides unlock WhatsApp
                                    chat.
                                </p>
                            </div>
                        </RevealOnScroll>

                        <RevealOnScroll delayMs={160}>
                            <div className="bg-linen/60 border border-olive/10 rounded-2xl p-5 space-y-2 h-full">
                                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-olive text-white text-xs font-bold">
                                    3
                                </span>
                                <h3 className="font-serif font-bold text-base">
                                    Verify Work &amp; Rate
                                </h3>
                                <p className="text-xs text-charcoal/75 leading-relaxed">
                                    Track progress from Accepted to Completed,
                                    verify the work is done, and leave an honest
                                    star rating for your community.
                                </p>
                            </div>
                        </RevealOnScroll>
                    </div>
                </div>
            </section>

            {/* 5. FULL-WIDTH ABOUT SKILLFINDER (Contact Us 072 Card Removed) */}
            <section id="about" className="w-full py-14 px-4">
                <div className="max-w-5xl mx-auto">
                    <RevealOnScroll>
                        <div className="bg-white border border-olive/15 rounded-3xl p-7 sm:p-10 shadow-sm space-y-8">
                            <div className="space-y-3 max-w-3xl">
                                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                                    About SkillFinder
                                </span>
                                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal">
                                    Built to Connect Local Communities With
                                    Skilled Hands You Can Trust.
                                </h2>
                                <p className="text-sm sm:text-base text-charcoal/80 leading-relaxed">
                                    Finding a dependable plumber, electrician,
                                    builder, carpenter, or handyman
                                    shouldn&apos;t depend on guesswork or
                                    endless phone calls. SkillFinder bridges the
                                    gap between South African households and
                                    hardworking local artisans and registered
                                    trade businesses—for everything from full
                                    home renovations down to small quick fixes
                                    like repairing a sticking door or clearing a
                                    blocked drain.
                                </p>
                                <p className="text-sm text-charcoal/75 leading-relaxed">
                                    Every trade profile focuses on proof over
                                    promises: real before-and-after project
                                    photos and videos, verified customer
                                    ratings, live online availability, and clear
                                    communication on who is arriving at your
                                    gate. Best of all, SkillFinder connects
                                    households and tradespeople directly—with
                                    zero middleman markups.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                                <div className="rounded-2xl bg-linen/70 border border-olive/10 p-4 space-y-1.5">
                                    <p className="text-xs font-bold uppercase tracking-wider text-olive">
                                        Real Proof of Work
                                    </p>
                                    <p className="text-xs text-charcoal/75 leading-relaxed">
                                        Compare genuine before-and-after photos,
                                        short videos, and verified completed job
                                        counts before hiring.
                                    </p>
                                </div>

                                <div className="rounded-2xl bg-linen/70 border border-olive/10 p-4 space-y-1.5">
                                    <p className="text-xs font-bold uppercase tracking-wider text-olive">
                                        Big Projects &amp; Small Fixes
                                    </p>
                                    <p className="text-xs text-charcoal/75 leading-relaxed">
                                        Whether you need a roof installed or a
                                        single hinge or leaking tap repaired,
                                        post it and get help fast.
                                    </p>
                                </div>

                                <div className="rounded-2xl bg-linen/70 border border-olive/10 p-4 space-y-1.5">
                                    <p className="text-xs font-bold uppercase tracking-wider text-olive">
                                        Safety &amp; Transparency
                                    </p>
                                    <p className="text-xs text-charcoal/75 leading-relaxed">
                                        Know when pros are online, keep contact
                                        details private until acceptance, and
                                        see exact crew headcounts before
                                        arrival.
                                    </p>
                                </div>

                                <div className="rounded-2xl bg-linen/70 border border-olive/10 p-4 space-y-1.5">
                                    <p className="text-xs font-bold uppercase tracking-wider text-[#9A631E]">
                                        Growing Local Businesses
                                    </p>
                                    <p className="text-xs text-charcoal/75 leading-relaxed">
                                        Both independent artisans and registered
                                        trade companies get a clean public
                                        showcase to win steady work in their
                                        town.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </RevealOnScroll>
                </div>
            </section>
        </main>
    );
}
