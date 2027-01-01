"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getAdminDashboardData, setArtisanVerification } from "@/actions/admin";
import VerifiedBadge from "@/components/VerifiedBadge";
import LightLoader, { JobCardSkeletonList } from "@/components/LightLoader";

interface AdminProvider {
    userId: string;
    name: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
    trade: string;
    additionalTradesList: string[];
    city: string;
    suburb: string;
    isBusiness: boolean;
    businessName: string | null;
    registrationNumber: string | null;
    defaultTeamSize: number;
    isVerified: boolean;
    verifiedAt: Date | string | null;
    avgRating: number;
    completedJobs: number;
}

interface AdminJob {
    id: number;
    title: string;
    trade: string;
    isSmallJob: boolean;
    budget: number | null;
    city: string;
    suburb: string;
    status: string;
    additionalPeopleCount: number;
    createdAt: Date | string;
    completedAt: Date | string | null;
    customerName: string;
    artisanName: string | null;
}

function formatDateTime(value?: Date | string | null) {
    if (!value) return "—";
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-ZA", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function AdminDashboardPage() {
    const [user, setUser] = useState<User | null>(null);
    const [ready, setReady] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [providers, setProviders] = useState<AdminProvider[]>([]);
    const [jobs, setJobs] = useState<AdminJob[]>([]);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [tab, setTab] = useState<"providers" | "jobs">("providers");

    const loadAdminData = useCallback(async (currentUser: User) => {
        setError(null);
        const token = await currentUser.getIdToken();
        const data = await getAdminDashboardData(token);
        setProviders(data.providers);
        setJobs(data.jobs);
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (!currentUser) {
                setReady(true);
                return;
            }
            try {
                await loadAdminData(currentUser);
            } catch (err) {
                setError(err instanceof Error ? err.message : "Access denied.");
            } finally {
                setReady(true);
            }
        });
        return () => unsubscribe();
    }, [loadAdminData]);

    async function handleToggleVerify(userId: string, nextVerified: boolean) {
        if (!user) return;
        setBusyId(userId);
        setError(null);
        try {
            const token = await user.getIdToken();
            await setArtisanVerification(token, userId, nextVerified);
            await loadAdminData(user);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not update verification status.",
            );
        } finally {
            setBusyId(null);
        }
    }

    if (!ready) {
        return (
            <main className="min-h-screen bg-linen px-4 py-10">
                <div className="max-w-5xl mx-auto space-y-6">
                    <LightLoader label="Loading SkillFinder Admin..." />
                    <JobCardSkeletonList count={2} />
                </div>
            </main>
        );
    }

    if (!user || error?.includes("Unauthorized")) {
        return (
            <main className="min-h-screen bg-linen px-4 py-16 flex items-center justify-center">
                <div className="max-w-md w-full bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-4">
                    <h1 className="font-serif text-xl font-bold">
                        Admin Access Only
                    </h1>
                    <p className="text-sm text-charcoal/70">
                        {error ||
                            "Sign in with an authorized SkillFinder admin account to continue."}
                    </p>
                    <Link
                        href="/login"
                        className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl bg-olive text-white text-sm font-semibold"
                    >
                        Go to Sign In
                    </Link>
                </div>
            </main>
        );
    }

    const pendingCount = providers.filter((p) => !p.isVerified).length;
    const verifiedCount = providers.filter((p) => p.isVerified).length;
    const completedCount = jobs.filter((j) => j.status === "completed").length;

    return (
        <main className="min-h-screen bg-linen text-charcoal py-8 px-4">
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                            Owner Backend
                        </span>
                        <h1 className="font-serif text-2xl sm:text-3xl font-bold mt-2">
                            SkillFinder Admin Dashboard
                        </h1>
                        <p className="text-xs sm:text-sm text-charcoal/70">
                            Verify artisans &amp; businesses and view full
                            archived job history.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => loadAdminData(user)}
                        className="min-h-[42px] px-4 rounded-xl border border-olive/25 bg-white hover:bg-sage/50 text-xs font-semibold text-olive"
                    >
                        Refresh Data
                    </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white border border-olive/15 rounded-2xl p-4">
                        <p className="text-[11px] uppercase text-charcoal/60 font-semibold">
                            Pending Verification
                        </p>
                        <p className="text-2xl font-bold text-[#C88A3B] mt-1">
                            {pendingCount}
                        </p>
                    </div>
                    <div className="bg-white border border-olive/15 rounded-2xl p-4">
                        <p className="text-[11px] uppercase text-charcoal/60 font-semibold">
                            Verified Pros
                        </p>
                        <p className="text-2xl font-bold text-emerald-700 mt-1">
                            {verifiedCount}
                        </p>
                    </div>
                    <div className="bg-white border border-olive/15 rounded-2xl p-4">
                        <p className="text-[11px] uppercase text-charcoal/60 font-semibold">
                            Total Jobs Saved
                        </p>
                        <p className="text-2xl font-bold text-olive mt-1">
                            {jobs.length}
                        </p>
                    </div>
                    <div className="bg-white border border-olive/15 rounded-2xl p-4">
                        <p className="text-[11px] uppercase text-charcoal/60 font-semibold">
                            Completed Jobs
                        </p>
                        <p className="text-2xl font-bold text-charcoal mt-1">
                            {completedCount}
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                        {error}
                    </div>
                )}

                {/* Tabs */}
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => setTab("providers")}
                        className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold border ${
                            tab === "providers"
                                ? "bg-olive text-white border-olive"
                                : "bg-white text-charcoal border-olive/20 hover:bg-sage/40"
                        }`}
                    >
                        Artisans &amp; Businesses ({providers.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab("jobs")}
                        className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold border ${
                            tab === "jobs"
                                ? "bg-olive text-white border-olive"
                                : "bg-white text-charcoal border-olive/20 hover:bg-sage/40"
                        }`}
                    >
                        All Jobs &amp; Archive ({jobs.length})
                    </button>
                </div>

                {tab === "providers" ? (
                    <div className="space-y-4">
                        {providers.map((p) => {
                            const displayName =
                                p.isBusiness && p.businessName
                                    ? p.businessName
                                    : p.name;
                            return (
                                <div
                                    key={p.userId}
                                    className="bg-white border border-olive/15 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                >
                                    <div className="space-y-1.5 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="font-serif font-bold text-base">
                                                {displayName}
                                            </h2>
                                            {p.isVerified ? (
                                                <VerifiedBadge />
                                            ) : (
                                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
                                                    Pending Verification
                                                </span>
                                            )}
                                            {p.isBusiness && (
                                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-sage text-olive">
                                                    Business • Team of{" "}
                                                    {p.defaultTeamSize}
                                                </span>
                                            )}
                                        </div>

                                        <p className="text-xs text-charcoal/75 break-words">
                                            {p.trade}
                                            {p.additionalTradesList.length > 0
                                                ? ` + ${p.additionalTradesList.join(", ")}`
                                                : ""}{" "}
                                            • {p.suburb}, {p.city}
                                        </p>

                                        <p className="text-xs text-charcoal/65 break-all">
                                            Contact: {p.name} • {p.email}
                                            {p.phone ? ` • ${p.phone}` : ""}
                                            {p.registrationNumber
                                                ? ` • Reg: ${p.registrationNumber}`
                                                : ""}
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                        <Link
                                            href={`/artisans/${p.userId}`}
                                            className="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-xl border border-olive/20 text-xs font-semibold text-olive hover:bg-sage/50"
                                        >
                                            View Page
                                        </Link>
                                        {p.isVerified ? (
                                            <button
                                                type="button"
                                                disabled={busyId === p.userId}
                                                onClick={() =>
                                                    handleToggleVerify(
                                                        p.userId,
                                                        false,
                                                    )
                                                }
                                                className="min-h-[40px] px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold disabled:opacity-50"
                                            >
                                                {busyId === p.userId
                                                    ? "Updating..."
                                                    : "Revoke"}
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                disabled={busyId === p.userId}
                                                onClick={() =>
                                                    handleToggleVerify(
                                                        p.userId,
                                                        true,
                                                    )
                                                }
                                                className="min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50"
                                            >
                                                {busyId === p.userId
                                                    ? "Verifying..."
                                                    : "Approve & Verify"}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="space-y-3">
                        {jobs.map((job) => (
                            <div
                                key={job.id}
                                className="bg-white border border-olive/15 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                                <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-sage text-olive">
                                            {job.trade}
                                        </span>
                                        <span className="text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-linen text-charcoal/80">
                                            {job.status}
                                        </span>
                                    </div>
                                    <h3 className="font-serif font-semibold text-base">
                                        #{job.id} — {job.title}
                                    </h3>
                                    <p className="text-xs text-charcoal/70">
                                        Customer: {job.customerName} → Pro:{" "}
                                        {job.artisanName || "Unassigned"} •{" "}
                                        {job.suburb}, {job.city} • R
                                        {job.budget ?? 0}
                                    </p>
                                    <p className="text-[11px] text-charcoal/60">
                                        Posted: {formatDateTime(job.createdAt)}{" "}
                                        {job.completedAt
                                            ? `• Completed: ${formatDateTime(job.completedAt)}`
                                            : ""}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}
