import Link from "next/link";
import { db, withDbRetry } from "@/db";
import { users, artisanProfiles, jobs } from "@/db/schema";
import { eq, ilike, and, or, desc, isNull } from "drizzle-orm";
import CustomerLocationSync from "@/components/CustomerLocationSync";
import ImageWithFallback from "@/components/ImageWithFallback";
import UserAvatarWithStatus, {
    OnlineStatusPill,
} from "@/components/UserAvatarWithStatus";
import VerifiedBadge from "@/components/VerifiedBadge";
import RevealOnScroll from "@/components/RevealOnScroll";
import VerificationGuide from "@/components/VerificationGuide";
import { getTradeCoverPlaceholder } from "@/lib/placeholders";
import { STANDARD_TRADES, SMALL_JOB_CATEGORIES } from "@/lib/trades";
import { parseAdditionalTrades } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface HomeProps {
    searchParams: Promise<{
        view?: string;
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
    additionalTrades: string | null;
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
    isVerified: boolean;
}

interface OpenJobCardData {
    id: number;
    title: string;
    description: string;
    trade: string;
    isSmallJob: boolean;
    budget: number | null;
    city: string;
    suburb: string;
    customerName: string;
    customerAvatarUrl: string | null;
    customerLastSeenAt: Date | null;
}

function ArtisanCard({ artisan }: { artisan: ArtisanCardData }) {
    const displayName =
        artisan.isBusiness && artisan.businessName
            ? artisan.businessName
            : artisan.name;
    const extraTrades = parseAdditionalTrades(artisan.additionalTrades);

    return (
        <Link
            href={`/artisans/${artisan.id}`}
            className="group bg-white border border-olive/15 hover:border-olive/45 hover:shadow-md rounded-2xl p-4 sm:p-5 shadow-sm transition-all duration-300 flex flex-col justify-between space-y-4 h-full"
        >
            <div className="space-y-3.5">
                <div className="relative">
                    <ImageWithFallback
                        src={artisan.coverImageUrl || artisan.avatarUrl}
                        fallbackSrc={getTradeCoverPlaceholder(artisan.trade)}
                        alt={`${artisan.trade} work by ${displayName}`}
                        className="aspect-[16/10] w-full rounded-xl"
                    />
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-1.5">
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
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <h3 className="font-serif font-semibold text-base group-hover:text-olive transition truncate">
                                        {displayName}
                                    </h3>
                                    {artisan.isVerified && (
                                        <VerifiedBadge
                                            showLabel={false}
                                            size="sm"
                                        />
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                    <span className="text-[11px] font-semibold text-olive bg-sage/80 px-2.5 py-0.5 rounded-full">
                                        {artisan.trade}
                                    </span>
                                    {extraTrades.slice(0, 2).map((extra) => (
                                        <span
                                            key={extra}
                                            className="text-[10px] font-medium text-charcoal/75 bg-linen border border-olive/15 px-2 py-0.5 rounded-full"
                                        >
                                            +{extra}
                                        </span>
                                    ))}
                                    {extraTrades.length > 2 && (
                                        <span className="text-[10px] font-medium text-olive">
                                            +{extraTrades.length - 2} more
                                        </span>
                                    )}
                                </div>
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
                <span className="w-full inline-flex items-center justify-center min-h-[40px] rounded-xl bg-sage/60 group-hover:bg-olive text-olive group-hover:text-white text-xs font-semibold transition">
                    View Full Profile &amp; Gallery →
                </span>
            </div>
        </Link>
    );
}

export default async function HomePage({ searchParams }: HomeProps) {
    const params = await searchParams;
    const activeView = params.view === "jobs" ? "jobs" : "pros";
    const cityFilter = params.city?.trim() || "";
    const queryFilter = params.q?.trim() || "";
    const typeFilter =
        params.type === "business" || params.type === "artisan"
            ? params.type
            : "all";
    const showAll = params.show === "all";
    const tradeFilter =
        params.trade && params.trade !== "All Trades" ? params.trade : "";

    const artisanConditions = [eq(artisanProfiles.isVerified, true)];
    if (cityFilter) {
        artisanConditions.push(
            or(
                ilike(artisanProfiles.city, `%${cityFilter}%`),
                ilike(artisanProfiles.suburb, `%${cityFilter}%`),
            )!,
        );
    }
    if (tradeFilter) {
        artisanConditions.push(
            or(
                eq(artisanProfiles.trade, tradeFilter),
                ilike(artisanProfiles.additionalTrades, `%${tradeFilter}%`),
            )!,
        );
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
                ilike(artisanProfiles.additionalTrades, `%${queryFilter}%`),
                ilike(artisanProfiles.bio, `%${queryFilter}%`),
            )!,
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
        additionalTrades: artisanProfiles.additionalTrades,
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
        isVerified: artisanProfiles.isVerified,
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

    let localArtisans: ArtisanCardData[] = [];
    let topGlobalArtisans: ArtisanCardData[] = [];
    let filteredOpenJobs: OpenJobCardData[] = [];
    let allRecentOpenJobs: OpenJobCardData[] = [];
    let dbUnavailable = false;

    try {
        [
            localArtisans,
            topGlobalArtisans,
            filteredOpenJobs,
            allRecentOpenJobs,
        ] = await withDbRetry(() =>
            Promise.all([
                db
                    .select(artisanSelect)
                    .from(artisanProfiles)
                    .innerJoin(users, eq(artisanProfiles.userId, users.id))
                    .where(and(...artisanConditions))
                    .orderBy(
                        desc(artisanProfiles.avgRating),
                        desc(artisanProfiles.completedJobs),
                    )
                    .limit(24),
                db
                    .select(artisanSelect)
                    .from(artisanProfiles)
                    .innerJoin(users, eq(artisanProfiles.userId, users.id))
                    .where(eq(artisanProfiles.isVerified, true))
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
                    .where(
                        and(
                            eq(jobs.status, "open"),
                            isNull(jobs.assignedArtisanId),
                        ),
                    )
                    .orderBy(desc(jobs.id))
                    .limit(9),
            ]),
        );
    } catch (err) {
        console.error("HomePage DB load error:", err);
        dbUnavailable = true;
    }

    const displayedOpenJobs =
        filteredOpenJobs.length > 0 ? filteredOpenJobs : allRecentOpenJobs;
    const showingFallbackJobs =
        filteredOpenJobs.length === 0 && allRecentOpenJobs.length > 0;

    const hasActiveFilter = Boolean(
        cityFilter || tradeFilter || queryFilter || typeFilter !== "all",
    );

    const buildHref = (overrides: {
        view?: "pros" | "jobs";
        type?: "all" | "artisan" | "business";
        clear?: boolean;
    }) => {
        const sp = new URLSearchParams();
        const nextView = overrides.view ?? activeView;
        if (nextView !== "pros") sp.set("view", nextView);
        if (!overrides.clear) {
            if (cityFilter) sp.set("city", cityFilter);
            if (tradeFilter) sp.set("trade", tradeFilter);
            if (queryFilter) sp.set("q", queryFilter);
            const nextType = overrides.type ?? typeFilter;
            if (nextType !== "all" && nextView === "pros") {
                sp.set("type", nextType);
            }
            if (showAll || !cityFilter) sp.set("show", "all");
        } else {
            sp.set("show", "all");
        }
        const qs = sp.toString();
        return qs ? `/?${qs}#feed` : "/#feed";
    };

    return (
        <main className="min-h-screen bg-linen text-charcoal">
            <CustomerLocationSync
                hasCityFilter={Boolean(cityFilter)}
                hasTradeFilter={Boolean(tradeFilter)}
                hasSearchQuery={Boolean(queryFilter)}
                showAll={showAll}
            />

            {dbUnavailable && (
                <div className="max-w-5xl mx-auto px-4 pt-6">
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900">
                        We&apos;re reconnecting to the live directory. Please
                        refresh in a moment.
                    </div>
                </div>
            )}

            {/* High-Contrast Split Hero With Craftsmanship Photo Strip */}
            <section className="max-w-5xl mx-auto px-4 pt-8 sm:pt-12 pb-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-7 space-y-5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Verified Local Artisans &amp; Trade Businesses
                        </span>

                        <div className="space-y-2.5">
                            <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                                {cityFilter
                                    ? `Verified artisans & businesses in ${cityFilter}.`
                                    : "Trusted hands for big projects & small home fixes."}
                            </h1>
                            <p className="text-charcoal/75 text-sm sm:text-base leading-relaxed max-w-xl">
                                Compare vetted solo artisans and registered
                                trade businesses across South Africa, zoom into
                                real before-and-after work, and chat directly on
                                WhatsApp once your job is accepted.
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3">
                            <Link
                                href="/post-job"
                                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[46px] bg-olive hover:bg-olive-dark text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition shadow-sm"
                            >
                                + Post a Job
                            </Link>
                            <Link
                                href={buildHref({ view: "pros" })}
                                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[46px] bg-white hover:bg-sage/40 border border-olive/20 text-charcoal font-semibold px-5 py-2.5 rounded-xl text-sm transition"
                            >
                                Browse Verified Pros
                            </Link>
                            <a
                                href="#get-verified"
                                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[46px] bg-sage/60 hover:bg-sage text-olive font-semibold px-4 py-2.5 rounded-xl text-sm transition"
                            >
                                Get Verified
                            </a>
                        </div>

                        {/* Compact Trust Metrics Strip */}
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-charcoal/70 font-medium">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="text-emerald-600 font-bold">
                                    ✓
                                </span>
                                ID &amp; Trade Vetted Feed
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="text-emerald-600 font-bold">
                                    ✓
                                </span>
                                Upfront Arrival Crew Size
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="text-emerald-600 font-bold">
                                    ✓
                                </span>
                                Zero Middleman Fees
                            </span>
                        </div>
                    </div>

                    {/* Visual Craftsmanship Image Mosaic */}
                    <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                        <div className="col-span-2 relative rounded-2xl overflow-hidden border border-olive/15 shadow-sm aspect-[16/9]">
                            <ImageWithFallback
                                src="/images/hero_sa_craftsman.jpg"
                                fallbackSrc="/images/artisan_carpenter_studio.jpg"
                                alt="Skilled South African craftsman at work"
                                className="h-full w-full"
                                priority
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-charcoal/60 via-transparent to-transparent" />
                            <span className="absolute bottom-3 left-3 text-[11px] font-semibold text-white bg-charcoal/65 backdrop-blur-xs px-3 py-1 rounded-full">
                                Real Local Craftsmanship
                            </span>
                        </div>
                        <div className="relative rounded-2xl overflow-hidden border border-olive/15 shadow-sm aspect-[4/3]">
                            <ImageWithFallback
                                src="/images/artisan_plumber_pro.jpg"
                                fallbackSrc="/images/hero_sa_craftsman.jpg"
                                alt="Local plumbing and drain repair"
                                className="h-full w-full"
                            />
                            <span className="absolute bottom-2 left-2 text-[10px] font-semibold text-white bg-olive/85 px-2.5 py-0.5 rounded-full">
                                Plumbing &amp; Fixes
                            </span>
                        </div>
                        <div className="relative rounded-2xl overflow-hidden border border-olive/15 shadow-sm aspect-[4/3]">
                            <ImageWithFallback
                                src="/images/artisan_solar_tech.jpg"
                                fallbackSrc="/images/hero_sa_craftsman.jpg"
                                alt="Electrical and solar installations"
                                className="h-full w-full"
                            />
                            <span className="absolute bottom-2 left-2 text-[10px] font-semibold text-white bg-[#9A631E]/90 px-2.5 py-0.5 rounded-full">
                                Electrical &amp; Solar
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Split Top-Level Audience Tabs: Find a Pro vs Open Jobs */}
            <section
                id="feed"
                className="max-w-5xl mx-auto px-4 pb-12 space-y-5"
            >
                <div className="bg-white/90 border border-olive/15 rounded-2xl p-2 shadow-xs grid grid-cols-2 gap-2">
                    <Link
                        href={buildHref({ view: "pros" })}
                        className={`min-h-[46px] rounded-xl px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition ${
                            activeView === "pros"
                                ? "bg-olive text-white shadow-xs"
                                : "text-charcoal/80 hover:bg-sage/50 hover:text-olive"
                        }`}
                    >
                        <span>Find a Verified Pro</span>
                        <span
                            className={`text-[11px] px-2 py-0.5 rounded-full ${
                                activeView === "pros"
                                    ? "bg-white/20 text-white"
                                    : "bg-sage text-olive"
                            }`}
                        >
                            {localArtisans.length}
                        </span>
                    </Link>

                    <Link
                        href={buildHref({ view: "jobs" })}
                        className={`min-h-[46px] rounded-xl px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition ${
                            activeView === "jobs"
                                ? "bg-olive text-white shadow-xs"
                                : "text-charcoal/80 hover:bg-sage/50 hover:text-olive"
                        }`}
                    >
                        <span>Open Customer Jobs</span>
                        <span
                            className={`text-[11px] px-2 py-0.5 rounded-full ${
                                activeView === "jobs"
                                    ? "bg-white/20 text-white"
                                    : "bg-[#C88A3B]/15 text-[#9A631E]"
                            }`}
                        >
                            {displayedOpenJobs.length}
                        </span>
                    </Link>
                </div>

                {/* Search & Filter Bar */}
                <form
                    method="GET"
                    action="/"
                    className="bg-white border border-olive/15 rounded-2xl p-3.5 sm:p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                    <input type="hidden" name="view" value={activeView} />
                    {activeView === "pros" && typeFilter !== "all" && (
                        <input type="hidden" name="type" value={typeFilter} />
                    )}

                    <input
                        type="text"
                        name="q"
                        defaultValue={queryFilter}
                        placeholder={
                            activeView === "jobs"
                                ? "Search job title or keyword..."
                                : "Search name, business or skill..."
                        }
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
                                href={buildHref({ clear: true })}
                                className="px-4 min-h-[44px] rounded-xl border border-olive/20 text-sm text-charcoal/70 hover:bg-sage/40 transition flex items-center justify-center"
                            >
                                All
                            </Link>
                        )}
                    </div>
                </form>

                {/* TAB 1: FIND A VERIFIED PRO */}
                {activeView === "pros" ? (
                    <div className="space-y-8">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-medium text-charcoal/65 mr-1">
                                    Show:
                                </span>
                                {(
                                    [
                                        {
                                            id: "all",
                                            label: "All Verified Pros",
                                        },
                                        {
                                            id: "artisan",
                                            label: "Solo Artisans",
                                        },
                                        {
                                            id: "business",
                                            label: "Trade Businesses",
                                        },
                                    ] as const
                                ).map((tab) => (
                                    <Link
                                        key={tab.id}
                                        href={buildHref({
                                            view: "pros",
                                            type: tab.id,
                                        })}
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

                            {cityFilter && (
                                <span className="text-xs font-semibold text-olive bg-sage px-3 py-1 rounded-full">
                                    Area: {cityFilter}
                                </span>
                            )}
                        </div>

                        {localArtisans.length === 0 ? (
                            /* Smart Cold-Start Empty State */
                            <div className="space-y-8">
                                <div className="bg-white border border-olive/20 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-xs">
                                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#9A631E] bg-[#C88A3B]/15 px-3 py-1 rounded-full">
                                        {cityFilter
                                            ? `Growing in ${cityFilter}`
                                            : "Onboarding Verified Pros"}
                                    </span>
                                    <div className="space-y-1.5 max-w-lg mx-auto">
                                        <h2 className="font-serif text-xl font-bold text-charcoal">
                                            {cityFilter
                                                ? `No verified pros listed in ${cityFilter} for this filter yet.`
                                                : "No verified pros matched your search yet."}
                                        </h2>
                                        <p className="text-xs sm:text-sm text-charcoal/70 leading-relaxed">
                                            Because SkillFinder vets every
                                            artisan and business before showing
                                            them publicly, new towns fill up
                                            step by step. Post your job on the
                                            board so nearby verified pros can
                                            claim it, or view all verified pros
                                            below.
                                        </p>
                                    </div>
                                    <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-1">
                                        <Link
                                            href="/post-job"
                                            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs sm:text-sm font-semibold transition"
                                        >
                                            + Post a Job Request
                                        </Link>
                                        <Link
                                            href={buildHref({
                                                view: "pros",
                                                clear: true,
                                            })}
                                            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-olive/25 bg-white hover:bg-sage/40 text-olive text-xs sm:text-sm font-semibold transition"
                                        >
                                            Browse All South Africa
                                        </Link>
                                        <Link
                                            href="/login"
                                            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-[#C88A3B]/40 bg-[#C88A3B]/10 hover:bg-[#C88A3B]/20 text-[#9A631E] text-xs sm:text-sm font-semibold transition"
                                        >
                                            Are You a Local Pro? Join Free
                                        </Link>
                                    </div>
                                </div>

                                {topGlobalArtisans.length > 0 && (
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <h3 className="font-serif text-lg sm:text-xl font-bold">
                                                Top Verified Pros Across South
                                                Africa
                                            </h3>
                                            <span className="text-xs font-semibold text-[#C88A3B] bg-[#C88A3B]/15 px-2.5 py-1 rounded-full">
                                                Verified Leaders
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                                            {topGlobalArtisans.map(
                                                (artisan, idx) => (
                                                    <RevealOnScroll
                                                        key={`fallback-${artisan.id}`}
                                                        delayMs={Math.min(
                                                            idx * 60,
                                                            240,
                                                        )}
                                                    >
                                                        <ArtisanCard
                                                            artisan={artisan}
                                                        />
                                                    </RevealOnScroll>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}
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
                    </div>
                ) : (
                    /* TAB 2: OPEN CUSTOMER JOBS (Dedicated Artisan & Business Feed) */
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-serif text-lg sm:text-xl font-bold">
                                    {cityFilter && !showingFallbackJobs
                                        ? `Open Customer Jobs in ${cityFilter} (${displayedOpenJobs.length})`
                                        : `Latest Open Customer Jobs (${displayedOpenJobs.length})`}
                                </h2>
                                <p className="text-xs text-charcoal/65 mt-0.5">
                                    Verified artisans and trade businesses can
                                    accept these jobs directly inside My Jobs.
                                </p>
                            </div>
                            <Link
                                href="/dashboard"
                                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[42px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                            >
                                Open My Jobs to Accept →
                            </Link>
                        </div>

                        {displayedOpenJobs.length === 0 ? (
                            <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-3">
                                <p className="font-medium text-charcoal">
                                    No open customer jobs posted right now.
                                </p>
                                <p className="text-xs sm:text-sm text-charcoal/65">
                                    Need help with a repair or project? Post a
                                    job so verified local artisans can claim it.
                                </p>
                                <Link
                                    href="/post-job"
                                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                                >
                                    + Post a Job
                                </Link>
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
                                                        src={
                                                            job.customerAvatarUrl
                                                        }
                                                        name={job.customerName}
                                                        lastSeenAt={
                                                            job.customerLastSeenAt
                                                        }
                                                        size="sm"
                                                    />
                                                    <div className="text-xs text-charcoal/70 leading-snug min-w-0">
                                                        <p className="font-medium text-charcoal truncate">
                                                            {job.customerName}
                                                        </p>
                                                        <p className="truncate">
                                                            {job.suburb},{" "}
                                                            {job.city}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="pt-3 border-t border-olive/10 flex items-center justify-between gap-2">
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
                    </div>
                )}
            </section>

            {/* DEEP OLIVE VERIFICATION GUIDE BAND (Breaks Up White-Card Repetition) */}
            <VerificationGuide />

            {/* FULL-WIDTH ABOUT US WITH LEFT-SIDE ICONS */}
            <section
                id="about"
                className="w-full bg-white border-b border-olive/15 py-14 sm:py-16 px-4 sm:px-8 lg:px-14"
            >
                <div className="max-w-7xl mx-auto space-y-10">
                    <RevealOnScroll>
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                            <div className="lg:col-span-5 space-y-3">
                                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                                    About SkillFinder
                                </span>
                                <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-charcoal leading-tight">
                                    Connecting South African Homes With Verified
                                    Hands You Can Trust.
                                </h2>
                            </div>

                            <div className="lg:col-span-7 space-y-3.5 text-sm sm:text-base text-charcoal/80 leading-relaxed">
                                <p>
                                    Finding a dependable plumber, electrician,
                                    carpenter, painter, builder, or handyman
                                    should never depend on guesswork.
                                    SkillFinder brings South African households
                                    together with vetted local artisans and
                                    registered trade businesses—covering
                                    everything from full home projects down to
                                    everyday small repairs like fixing a
                                    sticking door or unblocking a drain.
                                </p>
                                <p className="text-sm text-charcoal/75">
                                    Every trade profile on our public feed is
                                    checked before going live and built around
                                    real proof: genuine before-and-after photos
                                    and videos, multi-skill listings, live
                                    online availability, and upfront crew
                                    headcounts so you always know who is coming
                                    to your gate.
                                </p>
                            </div>
                        </div>
                    </RevealOnScroll>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        <RevealOnScroll delayMs={0}>
                            <div className="rounded-2xl bg-linen/75 border border-olive/15 p-5 space-y-2.5 h-full hover:border-olive/35 transition">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-sage text-olive flex items-center justify-center shrink-0">
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="w-5 h-5"
                                            aria-hidden="true"
                                        >
                                            <rect
                                                x="3"
                                                y="5"
                                                width="18"
                                                height="14"
                                                rx="2"
                                            />
                                            <circle cx="8.5" cy="10" r="1.5" />
                                            <path d="m21 15-4.5-4.5L9 18" />
                                        </svg>
                                    </span>
                                    <h3 className="text-sm font-bold text-olive leading-snug">
                                        Real Proof of Work
                                    </h3>
                                </div>
                                <p className="text-xs text-charcoal/75 leading-relaxed">
                                    Tap to inspect authentic before-and-after
                                    photos, project videos, and verified
                                    customer ratings before hiring.
                                </p>
                            </div>
                        </RevealOnScroll>

                        <RevealOnScroll delayMs={70}>
                            <div className="rounded-2xl bg-linen/75 border border-olive/15 p-5 space-y-2.5 h-full hover:border-olive/35 transition">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-sage text-olive flex items-center justify-center shrink-0">
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="w-5 h-5"
                                            aria-hidden="true"
                                        >
                                            <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5.6 5.6a2 2 0 1 0 2.8 2.8l5.6-5.6a4 4 0 0 0 5.4-5.4l-2.2 2.2-2.8-2.8 2.2-2.2Z" />
                                        </svg>
                                    </span>
                                    <h3 className="text-sm font-bold text-olive leading-snug">
                                        Big Projects &amp; Small Fixes
                                    </h3>
                                </div>
                                <p className="text-xs text-charcoal/75 leading-relaxed">
                                    Hire multi-skilled pros for full
                                    installations or quick household fixes like
                                    locks, leaking taps, and blocked drains.
                                </p>
                            </div>
                        </RevealOnScroll>

                        <RevealOnScroll delayMs={140}>
                            <div className="rounded-2xl bg-linen/75 border border-olive/15 p-5 space-y-2.5 h-full hover:border-olive/35 transition">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="w-5 h-5"
                                            aria-hidden="true"
                                        >
                                            <path d="M12 3 5 6v6c0 5 3.5 8 7 9 3.5-1 7-4 7-9V6l-7-3Z" />
                                            <path d="m9 12 2 2 4-4" />
                                        </svg>
                                    </span>
                                    <h3 className="text-sm font-bold text-emerald-800 leading-snug">
                                        Safety &amp; Transparency
                                    </h3>
                                </div>
                                <p className="text-xs text-charcoal/75 leading-relaxed">
                                    Only verified profiles appear on the feed,
                                    live status shows who is online, and crew
                                    size is confirmed before arrival.
                                </p>
                            </div>
                        </RevealOnScroll>

                        <RevealOnScroll delayMs={210}>
                            <div className="rounded-2xl bg-linen/75 border border-[#C88A3B]/25 p-5 space-y-2.5 h-full hover:border-[#C88A3B]/55 transition">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-[#C88A3B]/15 text-[#9A631E] flex items-center justify-center shrink-0">
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="w-5 h-5"
                                            aria-hidden="true"
                                        >
                                            <rect
                                                x="3"
                                                y="7"
                                                width="18"
                                                height="13"
                                                rx="2"
                                            />
                                            <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                            <path d="M3 12h18" />
                                        </svg>
                                    </span>
                                    <h3 className="text-sm font-bold text-[#9A631E] leading-snug">
                                        Growing Local Businesses
                                    </h3>
                                </div>
                                <p className="text-xs text-charcoal/75 leading-relaxed">
                                    Both independent artisans and registered
                                    trade companies get a dedicated showcase to
                                    win steady work across their area.
                                </p>
                            </div>
                        </RevealOnScroll>
                    </div>
                </div>
            </section>
        </main>
    );
}
