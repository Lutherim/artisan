import Link from "next/link";
import { db } from "@/db";
import { users, artisanProfiles, jobs } from "@/db/schema";
import { eq, ilike, and, desc, isNull } from "drizzle-orm";
import CustomerLocationSync from "@/components/CustomerLocationSync";
import ImageWithFallback from "@/components/ImageWithFallback";
import { getTradeCoverPlaceholder } from "@/lib/placeholders";

const TRADES = [
    "All Trades",
    "Plumber",
    "Electrician",
    "Builder",
    "Carpenter",
    "Roofer",
    "Tiler",
    "Painter",
    "Cabinet Installer",
    "Paver",
    "General Handyman",
];

interface HomeProps {
    searchParams: Promise<{ city?: string; trade?: string }>;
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
    coverImageUrl: string | null;
}

function ArtisanCard({ artisan }: { artisan: ArtisanCardData }) {
    return (
        <Link
            href={`/artisans/${artisan.id}`}
            className="group bg-white border border-olive/15 hover:border-olive/40 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between space-y-4"
        >
            <ImageWithFallback
                src={artisan.coverImageUrl || artisan.avatarUrl}
                fallbackSrc={getTradeCoverPlaceholder(artisan.trade)}
                alt={`${artisan.trade} work by ${artisan.name}`}
                className="aspect-[16/10] w-full rounded-xl"
            />
            <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <h3 className="font-serif font-semibold text-base group-hover:text-olive transition">
                            {artisan.name}
                        </h3>
                        <p className="text-xs font-medium text-olive bg-sage/70 inline-block px-2.5 py-0.5 rounded-full mt-1">
                            {artisan.trade}
                        </p>
                    </div>
                    <div className="text-right">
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

                <p className="text-sm text-charcoal/70 pt-1">
                    {artisan.suburb}, {artisan.city}
                </p>
            </div>

            <div className="pt-3 border-t border-olive/10 flex items-center justify-between text-xs text-charcoal/60">
                <span>View profile &amp; send offer</span>
                <span className="text-olive font-semibold group-hover:translate-x-0.5 transition">
                    →
                </span>
            </div>
        </Link>
    );
}

export default async function HomePage({ searchParams }: HomeProps) {
    const params = await searchParams;
    const cityFilter = params.city?.trim() || "";
    const tradeFilter =
        params.trade && params.trade !== "All Trades" ? params.trade : "";

    const conditions = [];
    if (cityFilter) {
        conditions.push(ilike(artisanProfiles.city, `%${cityFilter}%`));
    }
    if (tradeFilter) {
        conditions.push(eq(artisanProfiles.trade, tradeFilter));
    }

    const [localArtisans, topGlobalArtisans, recentOpenJobs] =
        await Promise.all([
            db
                .select({
                    id: users.id,
                    name: users.name,
                    trade: artisanProfiles.trade,
                    city: artisanProfiles.city,
                    suburb: artisanProfiles.suburb,
                    avgRating: artisanProfiles.avgRating,
                    completedJobs: artisanProfiles.completedJobs,
                    avatarUrl: users.avatarUrl,
                    coverImageUrl: artisanProfiles.coverImageUrl,
                })
                .from(artisanProfiles)
                .innerJoin(users, eq(artisanProfiles.userId, users.id))
                .where(conditions.length > 0 ? and(...conditions) : undefined)
                .orderBy(
                    desc(artisanProfiles.avgRating),
                    desc(artisanProfiles.completedJobs),
                ),
            db
                .select({
                    id: users.id,
                    name: users.name,
                    trade: artisanProfiles.trade,
                    city: artisanProfiles.city,
                    suburb: artisanProfiles.suburb,
                    avgRating: artisanProfiles.avgRating,
                    completedJobs: artisanProfiles.completedJobs,
                    avatarUrl: users.avatarUrl,
                    coverImageUrl: artisanProfiles.coverImageUrl,
                })
                .from(artisanProfiles)
                .innerJoin(users, eq(artisanProfiles.userId, users.id))
                .orderBy(
                    desc(artisanProfiles.avgRating),
                    desc(artisanProfiles.completedJobs),
                )
                .limit(6),
            db
                .select({
                    id: jobs.id,
                    title: jobs.title,
                    trade: jobs.trade,
                    budget: jobs.budget,
                    city: jobs.city,
                    suburb: jobs.suburb,
                    customerName: users.name,
                })
                .from(jobs)
                .innerJoin(users, eq(jobs.customerId, users.id))
                .where(
                    and(
                        eq(jobs.status, "open"),
                        isNull(jobs.assignedArtisanId),
                    ),
                )
                .orderBy(desc(jobs.id))
                .limit(6),
        ]);

    return (
        <main className="min-h-screen bg-linen text-charcoal">
            <CustomerLocationSync
                hasCityFilter={Boolean(cityFilter)}
                hasTradeFilter={Boolean(tradeFilter)}
            />

            {/* Hero Section */}
            <section className="max-w-5xl mx-auto px-4 pt-10 pb-6 space-y-5">
                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                    Trusted Local Artisans
                </span>

                <div className="max-w-2xl space-y-2">
                    <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                        {cityFilter
                            ? `Trusted artisans in ${cityFilter}.`
                            : "Find top-rated artisans in your area."}
                    </h1>
                    <p className="text-charcoal/75 text-sm sm:text-base leading-relaxed">
                        See skilled local tradespeople near you first, compare
                        ratings and before-and-after work, and connect directly
                        on WhatsApp once a job is accepted.
                    </p>
                </div>

                <div className="flex flex-wrap gap-3">
                    <Link
                        href="/post-job"
                        className="inline-flex items-center justify-center min-h-[44px] bg-olive hover:bg-olive-dark text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition"
                    >
                        + Post a Job
                    </Link>
                    <a
                        href="#artisans"
                        className="inline-flex items-center justify-center min-h-[44px] bg-white hover:bg-sage/40 border border-olive/20 text-charcoal font-medium px-5 py-2.5 rounded-xl text-sm transition"
                    >
                        Browse Artisans
                    </a>
                </div>
            </section>

            {/* Search & Filter Bar */}
            <section id="artisans" className="max-w-5xl mx-auto px-4 py-5">
                <form
                    method="GET"
                    action="/"
                    className="bg-white border border-olive/15 rounded-2xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3"
                >
                    <input
                        type="text"
                        name="city"
                        defaultValue={cityFilter}
                        placeholder="Your city (e.g. Polokwane)"
                        className="min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                    />

                    <select
                        name="trade"
                        defaultValue={tradeFilter || "All Trades"}
                        className="min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                    >
                        {TRADES.map((t) => (
                            <option key={t} value={t}>
                                {t}
                            </option>
                        ))}
                    </select>

                    <div className="flex gap-2">
                        <button
                            type="submit"
                            className="flex-1 min-h-[44px] bg-olive hover:bg-olive-dark text-white font-semibold py-2.5 rounded-xl text-sm transition"
                        >
                            Search
                        </button>
                        {(cityFilter || tradeFilter) && (
                            <Link
                                href="/"
                                className="px-4 min-h-[44px] rounded-xl border border-olive/20 text-sm text-charcoal/70 hover:bg-sage/40 transition flex items-center"
                            >
                                All
                            </Link>
                        )}
                    </div>
                </form>
            </section>

            {/* 1. ARTISANS IN YOUR AREA FIRST */}
            <section className="max-w-5xl mx-auto px-4 pb-10">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="font-serif text-xl font-bold">
                        {cityFilter
                            ? `Artisans in ${cityFilter} (${localArtisans.length})`
                            : `Available Artisans (${localArtisans.length})`}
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
                            No artisans listed in {cityFilter || "this filter"}{" "}
                            yet.
                        </p>
                        <p className="text-sm text-charcoal/65">
                            Post a job on the{" "}
                            <Link
                                href="/post-job"
                                className="text-olive underline font-medium"
                            >
                                job board
                            </Link>{" "}
                            or browse Top Rated artisans below.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {localArtisans.map((artisan) => (
                            <ArtisanCard
                                key={`local-${artisan.id}`}
                                artisan={artisan}
                            />
                        ))}
                    </div>
                )}
            </section>

            {/* 2. TOP RATED ON SKILLFINDER */}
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
                        {topGlobalArtisans.map((artisan) => (
                            <ArtisanCard
                                key={`top-${artisan.id}`}
                                artisan={artisan}
                            />
                        ))}
                    </div>
                </section>
            )}

            {/* 3. RECENT OPEN CUSTOMER REQUESTS (For Artisans Browsing the Homepage) */}
            {recentOpenJobs.length > 0 && (
                <section className="max-w-5xl mx-auto px-4 pb-12">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h2 className="font-serif text-xl font-bold">
                                Recent Customer Requests
                            </h2>
                            <p className="text-xs text-charcoal/65 mt-0.5">
                                Are you an artisan? Sign in to accept jobs in
                                your area from My Jobs.
                            </p>
                        </div>
                        <Link
                            href="/dashboard"
                            className="text-xs font-semibold text-olive hover:underline"
                        >
                            Open My Jobs →
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {recentOpenJobs.map((job) => (
                            <div
                                key={job.id}
                                className="bg-white border border-olive/15 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-3"
                            >
                                <div>
                                    <span className="inline-block text-[11px] font-semibold uppercase text-olive bg-sage px-2.5 py-0.5 rounded-full">
                                        {job.trade}
                                    </span>
                                    <h3 className="font-serif font-semibold text-base mt-2">
                                        {job.title}
                                    </h3>
                                    <p className="text-xs text-charcoal/65 mt-1">
                                        {job.suburb}, {job.city} • Posted by{" "}
                                        {job.customerName}
                                    </p>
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
                        ))}
                    </div>
                </section>
            )}

            {/* 4. HOW SKILLFINDER WORKS */}
            <section className="bg-white border-y border-olive/15 py-12 px-4">
                <div className="max-w-5xl mx-auto space-y-6">
                    <div className="text-center max-w-xl mx-auto">
                        <span className="text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                            Simple &amp; Private
                        </span>
                        <h2 className="font-serif text-2xl font-bold mt-3">
                            How SkillFinder Works
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        <div className="bg-linen/60 border border-olive/10 rounded-2xl p-5 space-y-2">
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-olive text-white text-xs font-bold">
                                1
                            </span>
                            <h3 className="font-serif font-bold text-base">
                                Post or Pick an Artisan
                            </h3>
                            <p className="text-xs text-charcoal/75 leading-relaxed">
                                Browse top-rated local artisans or post a public
                                job with a photo or short video—no technical
                                jargon needed.
                            </p>
                        </div>

                        <div className="bg-linen/60 border border-olive/10 rounded-2xl p-5 space-y-2">
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-olive text-white text-xs font-bold">
                                2
                            </span>
                            <h3 className="font-serif font-bold text-base">
                                Accept &amp; Chat on WhatsApp
                            </h3>
                            <p className="text-xs text-charcoal/75 leading-relaxed">
                                Phone numbers stay private until an artisan
                                accepts. Once accepted, both sides get a one-tap
                                WhatsApp button.
                            </p>
                        </div>

                        <div className="bg-linen/60 border border-olive/10 rounded-2xl p-5 space-y-2">
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-olive text-white text-xs font-bold">
                                3
                            </span>
                            <h3 className="font-serif font-bold text-base">
                                Complete &amp; Rate
                            </h3>
                            <p className="text-xs text-charcoal/75 leading-relaxed">
                                Track progress from Accepted to Completed, then
                                leave a star rating to help neighbors find the
                                best craftspeople.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* 5. ABOUT US & CONTACT US */}
            <section
                id="about"
                className="max-w-5xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-2 gap-6"
            >
                <div className="bg-white border border-olive/15 rounded-2xl p-6 space-y-3">
                    <h2 className="font-serif text-xl font-bold">
                        About SkillFinder
                    </h2>
                    <p className="text-sm text-charcoal/75 leading-relaxed">
                        SkillFinder connects South African households with
                        skilled local plumbers, electricians, builders, tilers,
                        and handymen. We focus on real before-and-after proof,
                        verified local ratings, and fast WhatsApp coordination
                        without middleman fees.
                    </p>
                </div>

                <div
                    id="contact"
                    className="bg-white border border-olive/15 rounded-2xl p-6 space-y-3"
                >
                    <h2 className="font-serif text-xl font-bold">Contact Us</h2>
                    <p className="text-sm text-charcoal/75 leading-relaxed">
                        Need help with a job request, artisan profile, or
                        partnership? Reach out to our support team directly:
                    </p>
                    <div className="text-sm space-y-1 pt-1">
                        <p>
                            <span className="font-semibold text-olive">
                                WhatsApp / Call:
                            </span>{" "}
                            <a
                                href="https://wa.me/27721862980"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:text-olive"
                            >
                                072 186 2980
                            </a>
                        </p>
                        <p>
                            <span className="font-semibold text-olive">
                                Location:
                            </span>{" "}
                            Polokwane, Limpopo, South Africa
                        </p>
                    </div>
                </div>
            </section>
        </main>
    );
}
