"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
    getDashboardOffers,
    updateOfferStatus,
    claimOpenJob,
    markJobCompleted,
    submitJobReview,
} from "@/actions/offers";

interface DashboardJob {
    id: string | number;
    title: string;
    description: string;
    trade: string;
    budget: number | null;
    city: string;
    suburb: string;
    status: string;
    mediaUrl: string | null;
    mediaType: string | null;
    customerId: string;
    assignedArtisanId: string | null;
    customerName: string;
    customerEmail: string;
    customerPhone: string | null;
    artisanName: string | null;
    artisanPhone: string | null;
    reviewRating: number | null;
}

function toWhatsAppUrl(phone: string, jobTitle: string) {
    const digits = phone.replace(/\D/g, "");
    const formatted = digits.startsWith("0") ? `27${digits.slice(1)}` : digits;
    const text = encodeURIComponent(
        `Hi! Following up on our accepted SkillFinder job: "${jobTitle}".`,
    );
    return `https://wa.me/${formatted}?text=${text}`;
}

function JobProgressTracker({ status }: { status: string }) {
    if (status === "declined") {
        return (
            <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 inline-block">
                Offer Declined
            </div>
        );
    }

    const step = status === "completed" ? 3 : status === "accepted" ? 2 : 1;

    const steps = [
        { num: 1, label: "Requested" },
        { num: 2, label: "Accepted" },
        { num: 3, label: "Completed" },
    ];

    return (
        <div className="flex items-center gap-2 pt-1">
            {steps.map((s, idx) => {
                const active = step >= s.num;
                return (
                    <div key={s.num} className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5">
                            <span
                                className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                    active
                                        ? "bg-olive text-white"
                                        : "bg-linen border border-olive/25 text-charcoal/50"
                                }`}
                            >
                                {active ? "✓" : s.num}
                            </span>
                            <span
                                className={`text-[11px] font-medium ${
                                    active ? "text-olive" : "text-charcoal/50"
                                }`}
                            >
                                {s.label}
                            </span>
                        </div>
                        {idx < steps.length - 1 && (
                            <div
                                className={`w-6 sm:w-10 h-0.5 rounded ${
                                    step > s.num ? "bg-olive" : "bg-olive/15"
                                }`}
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export default function DashboardPage() {
    const [user, setUser] = useState<User | null>(null);
    const [isArtisan, setIsArtisan] = useState(false);
    const [artisanCity, setArtisanCity] = useState<string | null>(null);
    const [jobs, setJobs] = useState<DashboardJob[]>([]);
    const [openJobs, setOpenJobs] = useState<DashboardJob[]>([]);
    const [ready, setReady] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | number | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Per-job customer rating state
    const [selectedRatings, setSelectedRatings] = useState<
        Record<string | number, number>
    >({});
    const [reviewComments, setReviewComments] = useState<
        Record<string | number, string>
    >({});

    const loadData = useCallback(async (currentUser: User) => {
        const idToken = await currentUser.getIdToken();
        const data = await getDashboardOffers(idToken);
        setIsArtisan(data.isArtisan);
        setArtisanCity(data.artisanCity);
        setJobs(data.jobs);
        setOpenJobs(data.openJobs);
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (!currentUser) {
                setReady(true);
                return;
            }
            try {
                await loadData(currentUser);
            } finally {
                setReady(true);
            }
        });
        return () => unsubscribe();
    }, [loadData]);

    // Lightweight auto-refresh every 45s when tab is visible
    useEffect(() => {
        if (!user) return;
        const interval = setInterval(() => {
            if (document.visibilityState === "visible") {
                loadData(user).catch(() => {});
            }
        }, 45000);
        return () => clearInterval(interval);
    }, [user, loadData]);

    async function handleStatusChange(
        jobId: string | number,
        newStatus: "accepted" | "declined",
    ) {
        if (!user) return;
        setUpdatingId(jobId);
        setError(null);

        const previousJobs = jobs;
        setJobs((prev) =>
            prev.map((job) =>
                job.id === jobId ? { ...job, status: newStatus } : job,
            ),
        );

        try {
            const idToken = await user.getIdToken();
            await updateOfferStatus(idToken, jobId as never, newStatus);
        } catch (err: unknown) {
            setJobs(previousJobs);
            setError(
                err instanceof Error ? err.message : "Could not update status.",
            );
        } finally {
            setUpdatingId(null);
        }
    }

    async function handleClaimJob(job: DashboardJob) {
        if (!user) return;
        setUpdatingId(job.id);
        setError(null);

        const previousOpen = openJobs;
        const previousJobs = jobs;
        setOpenJobs((prev) => prev.filter((j) => j.id !== job.id));
        setJobs((prev) => [
            { ...job, assignedArtisanId: user.uid, status: "accepted" },
            ...prev,
        ]);

        try {
            const idToken = await user.getIdToken();
            await claimOpenJob(idToken, job.id as never);
        } catch (err: unknown) {
            setOpenJobs(previousOpen);
            setJobs(previousJobs);
            setError(
                err instanceof Error ? err.message : "Could not accept job.",
            );
        } finally {
            setUpdatingId(null);
        }
    }

    async function handleCompleteJob(jobId: string | number) {
        if (!user) return;
        setUpdatingId(jobId);
        setError(null);

        const previousJobs = jobs;
        setJobs((prev) =>
            prev.map((job) =>
                job.id === jobId ? { ...job, status: "completed" } : job,
            ),
        );

        try {
            const idToken = await user.getIdToken();
            await markJobCompleted(idToken, jobId as never);
        } catch (err: unknown) {
            setJobs(previousJobs);
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not mark job completed.",
            );
        } finally {
            setUpdatingId(null);
        }
    }

    async function handleSubmitRating(jobId: string | number) {
        if (!user) return;
        const rating = selectedRatings[jobId] || 5;
        const comment = reviewComments[jobId] || "";
        setUpdatingId(jobId);
        setError(null);

        try {
            const idToken = await user.getIdToken();
            await submitJobReview(idToken, jobId as never, rating, comment);
            setJobs((prev) =>
                prev.map((job) =>
                    job.id === jobId ? { ...job, reviewRating: rating } : job,
                ),
            );
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not submit your rating.",
            );
        } finally {
            setUpdatingId(null);
        }
    }

    if (!ready) {
        return (
            <main className="min-h-screen bg-linen px-4 py-10">
                <div className="max-w-4xl mx-auto space-y-6">
                    <div className="flex items-center gap-3 text-sm font-medium text-olive">
                        <span className="w-5 h-5 rounded-full border-2 border-olive/25 border-t-olive animate-spin" />
                        <span>Loading...</span>
                    </div>
                    <div className="space-y-4 animate-pulse">
                        <div className="h-32 bg-white border border-olive/10 rounded-2xl" />
                        <div className="h-32 bg-white border border-olive/10 rounded-2xl" />
                    </div>
                </div>
            </main>
        );
    }

    if (!user) {
        return (
            <main className="min-h-screen bg-linen text-charcoal flex items-center justify-center px-4">
                <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-4 max-w-md w-full">
                    <h1 className="font-serif text-xl font-bold">
                        Sign in to view your account
                    </h1>
                    <Link
                        href="/login"
                        className="inline-flex items-center justify-center min-h-[44px] bg-olive hover:bg-olive-dark text-white text-sm font-semibold px-6 py-2.5 rounded-xl transition"
                    >
                        Go to Sign In
                    </Link>
                </div>
            </main>
        );
    }

    const incomingOffers = jobs.filter((j) => j.assignedArtisanId === user.uid);
    const sentOffers = jobs.filter((j) => j.customerId === user.uid);
    const availableOpenJobs = openJobs.filter((j) => j.customerId !== user.uid);

    return (
        <main className="min-h-screen bg-linen text-charcoal py-8 px-4">
            <div className="max-w-4xl mx-auto space-y-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-serif text-2xl sm:text-3xl font-bold">
                            {isArtisan ? "My Jobs" : "My Requests"}
                        </h1>
                        <p className="text-sm text-charcoal/70 mt-1">
                            {isArtisan
                                ? `Open jobs and direct requests in ${artisanCity || "your area"}.`
                                : "Track job progress, chat on WhatsApp, and rate completed work."}
                        </p>
                    </div>

                    {!isArtisan && (
                        <Link
                            href="/post-job"
                            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                        >
                            + Post a Job
                        </Link>
                    )}
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                        {error}
                    </div>
                )}

                {/* ARTISAN VIEW: Both Open Jobs & Direct Requests Visible Immediately */}
                {isArtisan ? (
                    <div className="space-y-10">
                        {/* 1. Open Customer Jobs in Artisan's Area */}
                        <section className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="font-serif text-xl font-bold">
                                    Open Customer Jobs in{" "}
                                    {artisanCity || "Your Area"} (
                                    {availableOpenJobs.length})
                                </h2>
                            </div>

                            {availableOpenJobs.length === 0 ? (
                                <div className="bg-white border border-olive/15 rounded-2xl p-6 text-sm text-charcoal/65">
                                    No open customer jobs in{" "}
                                    {artisanCity || "your area"} right now.
                                </div>
                            ) : (
                                availableOpenJobs.map((job) => (
                                    <div
                                        key={job.id}
                                        className="bg-white border border-olive/20 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-olive bg-sage px-2.5 py-0.5 rounded-full mb-1.5">
                                                    {job.trade}
                                                </span>
                                                <h3 className="font-serif font-semibold text-lg">
                                                    {job.title}
                                                </h3>
                                                <p className="text-xs text-charcoal/65 mt-0.5">
                                                    {job.customerName} •{" "}
                                                    {job.suburb}, {job.city}
                                                </p>
                                            </div>
                                            <span className="text-xs font-semibold uppercase px-3 py-1 rounded-full bg-sage text-olive">
                                                OPEN
                                            </span>
                                        </div>

                                        <p className="text-sm text-charcoal/80">
                                            {job.description}
                                        </p>

                                        {job.mediaUrl && (
                                            <div className="rounded-xl overflow-hidden border border-olive/15 bg-linen/50 max-w-md">
                                                {job.mediaType === "video" ? (
                                                    <video
                                                        src={job.mediaUrl}
                                                        controls
                                                        className="w-full max-h-64 object-cover"
                                                    />
                                                ) : (
                                                    <img
                                                        src={job.mediaUrl}
                                                        alt={job.title}
                                                        className="w-full max-h-64 object-cover"
                                                    />
                                                )}
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-olive/10">
                                            <span className="text-sm font-semibold text-olive">
                                                Budget: R{job.budget ?? 0}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={updatingId === job.id}
                                                onClick={() =>
                                                    handleClaimJob(job)
                                                }
                                                className="min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                                            >
                                                {updatingId === job.id
                                                    ? "Accepting..."
                                                    : "Accept Job"}
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </section>

                        {/* 2. Direct Requests & Accepted/Completed Jobs */}
                        <section className="space-y-4">
                            <h2 className="font-serif text-xl font-bold">
                                Your Direct Requests &amp; Active Jobs (
                                {incomingOffers.length})
                            </h2>

                            {incomingOffers.length === 0 ? (
                                <div className="bg-white border border-olive/15 rounded-2xl p-6 text-sm text-charcoal/65">
                                    No direct offers or active jobs yet.
                                </div>
                            ) : (
                                incomingOffers.map((job) => (
                                    <div
                                        key={job.id}
                                        className="bg-white border border-olive/15 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <h3 className="font-serif font-semibold text-lg">
                                                    {job.title}
                                                </h3>
                                                <p className="text-xs text-charcoal/65 mt-0.5">
                                                    From {job.customerName} •{" "}
                                                    {job.suburb}, {job.city}
                                                </p>
                                            </div>
                                            <span
                                                className={`text-xs font-semibold uppercase px-3 py-1 rounded-full ${
                                                    job.status === "completed"
                                                        ? "bg-olive text-white"
                                                        : job.status ===
                                                            "accepted"
                                                          ? "bg-sage text-olive"
                                                          : job.status ===
                                                              "declined"
                                                            ? "bg-red-50 text-red-700"
                                                            : "bg-[#C88A3B]/15 text-[#C88A3B]"
                                                }`}
                                            >
                                                {job.status}
                                            </span>
                                        </div>

                                        <JobProgressTracker
                                            status={job.status}
                                        />

                                        <p className="text-sm text-charcoal/80">
                                            {job.description}
                                        </p>

                                        {job.mediaUrl && (
                                            <div className="rounded-xl overflow-hidden border border-olive/15 bg-linen/50 max-w-md">
                                                {job.mediaType === "video" ? (
                                                    <video
                                                        src={job.mediaUrl}
                                                        controls
                                                        className="w-full max-h-64 object-cover"
                                                    />
                                                ) : (
                                                    <img
                                                        src={job.mediaUrl}
                                                        alt={job.title}
                                                        className="w-full max-h-64 object-cover"
                                                    />
                                                )}
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-olive/10">
                                            <span className="text-sm font-semibold text-olive">
                                                Budget: R{job.budget ?? 0}
                                            </span>

                                            {job.status === "pending" && (
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            updatingId ===
                                                            job.id
                                                        }
                                                        onClick={() =>
                                                            handleStatusChange(
                                                                job.id,
                                                                "declined",
                                                            )
                                                        }
                                                        className="min-h-[44px] px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold transition"
                                                    >
                                                        Decline
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            updatingId ===
                                                            job.id
                                                        }
                                                        onClick={() =>
                                                            handleStatusChange(
                                                                job.id,
                                                                "accepted",
                                                            )
                                                        }
                                                        className="min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                                                    >
                                                        Accept Offer
                                                    </button>
                                                </div>
                                            )}

                                            {job.status === "accepted" && (
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {job.customerPhone && (
                                                        <a
                                                            href={toWhatsAppUrl(
                                                                job.customerPhone,
                                                                job.title,
                                                            )}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold transition"
                                                        >
                                                            WhatsApp{" "}
                                                            {job.customerName}
                                                        </a>
                                                    )}
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            updatingId ===
                                                            job.id
                                                        }
                                                        onClick={() =>
                                                            handleCompleteJob(
                                                                job.id,
                                                            )
                                                        }
                                                        className="min-h-[44px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                                                    >
                                                        {updatingId === job.id
                                                            ? "Saving..."
                                                            : "Mark Completed ✓"}
                                                    </button>
                                                </div>
                                            )}

                                            {job.status === "completed" && (
                                                <span className="text-xs font-semibold text-olive">
                                                    {job.reviewRating
                                                        ? `Customer rated: ★ ${job.reviewRating}/5`
                                                        : "Completed • Waiting for customer rating"}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </section>
                    </div>
                ) : (
                    /* CUSTOMER VIEW: Tracker + WhatsApp + Star Rating Prompt */
                    <section className="space-y-4">
                        {sentOffers.length === 0 ? (
                            <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-3">
                                <p className="text-sm text-charcoal/70">
                                    You haven&apos;t posted any jobs or sent any
                                    offers yet.
                                </p>
                                <Link
                                    href="/"
                                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-olive text-white text-xs font-semibold"
                                >
                                    Browse Top Artisans
                                </Link>
                            </div>
                        ) : (
                            sentOffers.map((job) => {
                                const currentRating =
                                    selectedRatings[job.id] ?? 5;
                                return (
                                    <div
                                        key={job.id}
                                        className="bg-white border border-olive/15 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-4">
                                            <div>
                                                <h3 className="font-serif font-semibold text-base sm:text-lg">
                                                    {job.title}
                                                </h3>
                                                <p className="text-xs text-charcoal/65 mt-0.5">
                                                    {job.trade} • {job.suburb},{" "}
                                                    {job.city} • R
                                                    {job.budget ?? 0}
                                                </p>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {job.status === "accepted" &&
                                                    job.artisanPhone && (
                                                        <a
                                                            href={toWhatsAppUrl(
                                                                job.artisanPhone,
                                                                job.title,
                                                            )}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold transition"
                                                        >
                                                            WhatsApp{" "}
                                                            {job.artisanName ||
                                                                "Artisan"}
                                                        </a>
                                                    )}
                                                <span
                                                    className={`text-xs font-semibold uppercase px-3 py-1 rounded-full ${
                                                        job.status ===
                                                        "completed"
                                                            ? "bg-olive text-white"
                                                            : job.status ===
                                                                "accepted"
                                                              ? "bg-sage text-olive"
                                                              : job.status ===
                                                                  "declined"
                                                                ? "bg-red-50 text-red-700"
                                                                : "bg-[#C88A3B]/15 text-[#C88A3B]"
                                                    }`}
                                                >
                                                    {job.status}
                                                </span>
                                            </div>
                                        </div>

                                        <JobProgressTracker
                                            status={job.status}
                                        />

                                        {job.mediaUrl && (
                                            <div className="rounded-xl overflow-hidden border border-olive/15 bg-linen/50 max-w-xs">
                                                {job.mediaType === "video" ? (
                                                    <video
                                                        src={job.mediaUrl}
                                                        controls
                                                        className="w-full max-h-48 object-cover"
                                                    />
                                                ) : (
                                                    <img
                                                        src={job.mediaUrl}
                                                        alt={job.title}
                                                        className="w-full max-h-48 object-cover"
                                                    />
                                                )}
                                            </div>
                                        )}

                                        {/* Star Rating Prompt when Artisan marks job Completed */}
                                        {job.status === "completed" && (
                                            <div className="pt-3 border-t border-olive/10">
                                                {job.reviewRating ? (
                                                    <p className="text-xs font-semibold text-[#C88A3B]">
                                                        Thanks for rating{" "}
                                                        {job.artisanName ||
                                                            "your artisan"}
                                                        : ★ {job.reviewRating}/5
                                                    </p>
                                                ) : (
                                                    <div className="bg-linen/70 border border-olive/15 rounded-xl p-4 space-y-3">
                                                        <p className="text-xs font-semibold text-charcoal">
                                                            Job completed! How
                                                            did{" "}
                                                            {job.artisanName ||
                                                                "your artisan"}{" "}
                                                            do?
                                                        </p>
                                                        <div className="flex items-center gap-1.5">
                                                            {[
                                                                1, 2, 3, 4, 5,
                                                            ].map((star) => (
                                                                <button
                                                                    key={star}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setSelectedRatings(
                                                                            (
                                                                                prev,
                                                                            ) => ({
                                                                                ...prev,
                                                                                [job.id]:
                                                                                    star,
                                                                            }),
                                                                        )
                                                                    }
                                                                    className={`text-2xl transition ${
                                                                        star <=
                                                                        currentRating
                                                                            ? "text-[#C88A3B]"
                                                                            : "text-charcoal/25"
                                                                    }`}
                                                                    aria-label={`Rate ${star} stars`}
                                                                >
                                                                    ★
                                                                </button>
                                                            ))}
                                                            <span className="text-xs font-medium text-charcoal/70 ml-2">
                                                                {currentRating}{" "}
                                                                / 5
                                                            </span>
                                                        </div>

                                                        <div className="flex flex-col sm:flex-row gap-2">
                                                            <input
                                                                type="text"
                                                                value={
                                                                    reviewComments[
                                                                        job.id
                                                                    ] || ""
                                                                }
                                                                onChange={(e) =>
                                                                    setReviewComments(
                                                                        (
                                                                            prev,
                                                                        ) => ({
                                                                            ...prev,
                                                                            [job.id]:
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                        }),
                                                                    )
                                                                }
                                                                placeholder="Optional short review (e.g. Fast and neat work!)"
                                                                className="flex-1 min-h-[44px] rounded-xl border border-olive/20 bg-white px-3.5 text-xs focus:outline-none focus:ring-2 focus:ring-olive"
                                                            />
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    updatingId ===
                                                                    job.id
                                                                }
                                                                onClick={() =>
                                                                    handleSubmitRating(
                                                                        job.id,
                                                                    )
                                                                }
                                                                className="min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                                                            >
                                                                {updatingId ===
                                                                job.id
                                                                    ? "Submitting..."
                                                                    : "Submit Rating"}
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </section>
                )}
            </div>
        </main>
    );
}
