"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
    getDashboardOffers,
    updateOfferStatus,
    claimOpenJob,
    requestJobCompletion,
    confirmJobCompletionAndRate,
    submitJobReview,
    cancelJob,
} from "@/actions/offers";
import AnimatedRatingBadge from "@/components/AnimatedRatingBadge";
import UserAvatarWithStatus, {
    OnlineStatusPill,
} from "@/components/UserAvatarWithStatus";
import VerifiedBadge from "@/components/VerifiedBadge";
import LightLoader, { JobCardSkeletonList } from "@/components/LightLoader";
import RevealOnScroll from "@/components/RevealOnScroll";
import Toast, { type ToastState } from "@/components/Toast";

interface DashboardJob {
    id: number;
    title: string;
    description: string;
    trade: string;
    isSmallJob: boolean;
    budget: number | null;
    city: string;
    suburb: string;
    status: string;
    mediaUrl: string | null;
    mediaType: string | null;
    additionalPeopleCount: number;
    crewNotes: string | null;
    createdAt: Date | string;
    completedAt: Date | string | null;
    customerId: string;
    assignedArtisanId: string | null;
    customerName: string;
    customerEmail: string;
    customerPhone: string | null;
    customerAvatarUrl: string | null;
    customerLastSeenAt: Date | string | null;
    artisanName: string | null;
    artisanPhone: string | null;
    artisanAvatarUrl: string | null;
    artisanLastSeenAt: Date | string | null;
    artisanIsBusiness: boolean | null;
    artisanBusinessName: string | null;
    artisanIsVerified: boolean | null;
    reviewRating: number | null;
}

interface CurrentUserProfile {
    name: string;
    avatarUrl: string | null;
    lastSeenAt: Date | string | null;
    city: string;
    suburb: string;
}

interface AcceptTarget {
    mode: "open" | "direct";
    job: DashboardJob;
}

function formatDateTime(value?: Date | string | null) {
    if (!value) return null;
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString("en-ZA", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function toWhatsAppUrl(phone: string, jobTitle: string) {
    const digits = phone.replace(/\D/g, "");
    const formatted = digits.startsWith("0") ? `27${digits.slice(1)}` : digits;
    const text = encodeURIComponent(
        `Hi! Following up on our accepted SkillFinder job: "${jobTitle}".`,
    );
    return `https://wa.me/${formatted}?text=${text}`;
}

function formatStatusBadge(status: string) {
    switch (status) {
        case "completed":
            return { label: "Completed", cls: "bg-olive text-white" };
        case "awaiting_confirmation":
            return {
                label: "Awaiting Confirmation",
                cls: "bg-[#C88A3B]/20 text-[#9A631E]",
            };
        case "accepted":
            return { label: "Accepted", cls: "bg-sage text-olive" };
        case "declined":
            return { label: "Declined", cls: "bg-red-50 text-red-700" };
        case "cancelled":
            return {
                label: "Cancelled",
                cls: "bg-charcoal/10 text-charcoal/70",
            };
        case "open":
            return { label: "Open", cls: "bg-sage text-olive" };
        default:
            return { label: "Pending", cls: "bg-[#C88A3B]/15 text-[#C88A3B]" };
    }
}

function CrewArrivalBanner({
    additionalPeopleCount,
    crewNotes,
}: {
    additionalPeopleCount: number;
    crewNotes: string | null;
}) {
    const total = 1 + (additionalPeopleCount || 0);
    return (
        <div className="rounded-xl bg-sage/35 border border-olive/15 px-3.5 py-2.5 text-xs text-charcoal/85 space-y-0.5">
            <p className="font-semibold text-olive">
                Arrival Headcount:{" "}
                {additionalPeopleCount > 0
                    ? `${total} people total (Artisan + ${additionalPeopleCount} additional ${
                          additionalPeopleCount === 1 ? "person" : "people"
                      })`
                    : "1 person (Artisan solo)"}
            </p>
            {crewNotes && (
                <p className="text-charcoal/75">Crew note: {crewNotes}</p>
            )}
        </div>
    );
}

function JobProgressTracker({ status }: { status: string }) {
    if (status === "declined") {
        return (
            <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 inline-block">
                Offer Declined
            </div>
        );
    }
    if (status === "cancelled") {
        return (
            <div className="text-xs font-semibold text-charcoal/70 bg-charcoal/5 border border-charcoal/15 rounded-lg px-3 py-1.5 inline-block">
                Job Cancelled
            </div>
        );
    }

    const step =
        status === "completed"
            ? 4
            : status === "awaiting_confirmation"
              ? 3
              : status === "accepted"
                ? 2
                : 1;

    const steps = [
        { num: 1, label: "Requested" },
        { num: 2, label: "Accepted" },
        { num: 3, label: "Verify Work" },
        { num: 4, label: "Completed" },
    ];

    return (
        <div className="flex flex-wrap items-center gap-2 pt-1">
            {steps.map((s, idx) => {
                const active = step >= s.num;
                return (
                    <div
                        key={s.num}
                        className="flex items-center gap-1.5 sm:gap-2"
                    >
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
                                className={`w-4 sm:w-8 h-0.5 rounded ${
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
    const [currentProfile, setCurrentProfile] =
        useState<CurrentUserProfile | null>(null);
    const [isArtisan, setIsArtisan] = useState(false);
    const [isVerified, setIsVerified] = useState(false);
    const [isBusiness, setIsBusiness] = useState(false);
    const [businessName, setBusinessName] = useState<string | null>(null);
    const [artisanTrade, setArtisanTrade] = useState<string | null>(null);
    const [artisanCity, setArtisanCity] = useState<string | null>(null);
    const [defaultTeamSize, setDefaultTeamSize] = useState(1);
    const [artisanStats, setArtisanStats] = useState({
        avgRating: 0,
        completedJobs: 0,
        totalReviews: 0,
    });
    const [jobs, setJobs] = useState<DashboardJob[]>([]);
    const [archivedCount, setArchivedCount] = useState(0);
    const [openJobs, setOpenJobs] = useState<DashboardJob[]>([]);
    const [otherOpenJobs, setOtherOpenJobs] = useState<DashboardJob[]>([]);
    const [ready, setReady] = useState(false);
    const [updatingId, setUpdatingId] = useState<number | null>(null);
    const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
    const [toast, setToast] = useState<ToastState | null>(null);

    const [acceptTarget, setAcceptTarget] = useState<AcceptTarget | null>(null);
    const [bringingExtra, setBringingExtra] = useState(false);
    const [extraCount, setExtraCount] = useState(1);
    const [crewNotes, setCrewNotes] = useState("");

    const [selectedRatings, setSelectedRatings] = useState<
        Record<number, number>
    >({});
    const [reviewComments, setReviewComments] = useState<
        Record<number, string>
    >({});

    const showToast = useCallback(
        (type: "success" | "error", message: string) => {
            setToast({ type, message });
        },
        [],
    );

    const loadData = useCallback(async (currentUser: User) => {
        const idToken = await currentUser.getIdToken();
        const data = await getDashboardOffers(idToken);
        setIsArtisan(data.isArtisan);
        setIsVerified(Boolean(data.isVerified));
        setIsBusiness(Boolean(data.isBusiness));
        setBusinessName(data.businessName || null);
        setArtisanTrade(data.artisanTrade || null);
        setArtisanCity(data.artisanCity);
        setDefaultTeamSize(data.artisanDefaultTeamSize ?? 1);
        setCurrentProfile(data.currentUser);
        setArtisanStats(data.artisanStats);
        setJobs(data.jobs);
        setArchivedCount(data.archivedJobsCount ?? 0);
        setOpenJobs(data.openJobs);
        setOtherOpenJobs(data.otherOpenJobs ?? []);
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
            } catch (err) {
                showToast(
                    "error",
                    err instanceof Error
                        ? err.message
                        : "Could not load dashboard.",
                );
            } finally {
                setReady(true);
            }
        });
        return () => unsubscribe();
    }, [loadData, showToast]);

    useEffect(() => {
        if (!user) return;
        const interval = setInterval(() => {
            if (document.visibilityState === "visible") {
                loadData(user).catch(() => {});
            }
        }, 60_000);
        return () => clearInterval(interval);
    }, [user, loadData]);

    function openAcceptModal(mode: "open" | "direct", job: DashboardJob) {
        if (!isVerified) {
            showToast(
                "error",
                "Your profile is pending verification. Complete your profile to get verified first.",
            );
            return;
        }
        const suggestedExtra = Math.max(defaultTeamSize - 1, 0);
        setBringingExtra(suggestedExtra > 0);
        setExtraCount(suggestedExtra > 0 ? suggestedExtra : 1);
        setCrewNotes("");
        setAcceptTarget({ mode, job });
    }

    async function runAndSync(
        jobId: number,
        action: () => Promise<void>,
        successMessage: string,
    ) {
        if (!user) return;
        setUpdatingId(jobId);
        try {
            await action();
            showToast("success", successMessage);
        } catch (err: unknown) {
            showToast(
                "error",
                err instanceof Error
                    ? err.message
                    : "Action could not be completed.",
            );
        } finally {
            await loadData(user).catch(() => {});
            setUpdatingId(null);
        }
    }

    async function handleConfirmAcceptModal(e: React.FormEvent) {
        e.preventDefault();
        if (!user || !acceptTarget) return;
        const { mode, job } = acceptTarget;
        const additionalPeopleCount = bringingExtra
            ? Math.min(Math.max(Math.floor(extraCount) || 1, 1), 20)
            : 0;
        const trimmedNotes = bringingExtra ? crewNotes.trim() : "";
        setAcceptTarget(null);

        await runAndSync(
            job.id,
            async () => {
                const idToken = await user.getIdToken();
                if (mode === "open") {
                    await claimOpenJob(idToken, job.id, {
                        additionalPeopleCount,
                        crewNotes: trimmedNotes,
                    });
                } else {
                    await updateOfferStatus(idToken, job.id, "accepted", {
                        additionalPeopleCount,
                        crewNotes: trimmedNotes,
                    });
                }
            },
            "Job accepted! WhatsApp contact is now unlocked.",
        );
    }

    if (!ready) {
        return (
            <main className="min-h-screen bg-linen px-4 py-10">
                <div className="max-w-4xl mx-auto space-y-6">
                    <LightLoader label="Loading your jobs & live status..." />
                    <JobCardSkeletonList count={3} />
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
    const availableLocalOpenJobs = openJobs.filter(
        (j) => j.customerId !== user.uid,
    );
    const availableOtherOpenJobs = otherOpenJobs.filter(
        (j) => j.customerId !== user.uid,
    );
    const modalTotalPeople = 1 + (bringingExtra ? extraCount : 0);

    const myDisplayName =
        isArtisan && isBusiness && businessName
            ? businessName
            : currentProfile?.name || user.displayName || "My Account";

    const renderOpenJobCard = (job: DashboardJob) => (
        <RevealOnScroll key={job.id}>
            <div className="bg-white border border-olive/20 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                        <UserAvatarWithStatus
                            src={job.customerAvatarUrl}
                            name={job.customerName}
                            lastSeenAt={job.customerLastSeenAt}
                            size="md"
                        />
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-olive bg-sage px-2.5 py-0.5 rounded-full">
                                    {job.trade}
                                </span>
                                {job.isSmallJob && (
                                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#9A631E] bg-[#C88A3B]/15 px-2.5 py-0.5 rounded-full">
                                        Small Job
                                    </span>
                                )}
                                <OnlineStatusPill
                                    lastSeenAt={job.customerLastSeenAt}
                                />
                            </div>
                            <h3 className="font-serif font-semibold text-base sm:text-lg break-words">
                                {job.title}
                            </h3>
                            <p className="text-xs text-charcoal/65 mt-0.5">
                                {job.customerName} • {job.suburb}, {job.city}
                                {formatDateTime(job.createdAt)
                                    ? ` • Posted ${formatDateTime(job.createdAt)}`
                                    : ""}
                            </p>
                        </div>
                    </div>
                    <span className="text-xs font-semibold uppercase px-3 py-1 rounded-full bg-sage text-olive shrink-0">
                        OPEN
                    </span>
                </div>

                <p className="text-sm text-charcoal/80">{job.description}</p>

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
                    <button
                        type="button"
                        disabled={updatingId === job.id || !isVerified}
                        onClick={() => openAcceptModal("open", job)}
                        className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                    >
                        {updatingId === job.id
                            ? "Accepting..."
                            : isVerified
                              ? "Accept Job"
                              : "Verification Required"}
                    </button>
                </div>
            </div>
        </RevealOnScroll>
    );

    return (
        <main className="min-h-screen bg-linen text-charcoal py-8 px-4 pb-20">
            <Toast toast={toast} onClose={() => setToast(null)} />

            <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-serif text-2xl sm:text-3xl font-bold">
                            {isArtisan ? "My Jobs" : "My Requests"}
                        </h1>
                        <p className="text-sm text-charcoal/70 mt-1">
                            {isArtisan
                                ? `Showing your latest 7 activities & open jobs in ${artisanCity || "your area"}.`
                                : "Showing your latest 7 requests with live online status & completion timestamps."}
                        </p>
                    </div>

                    {!isArtisan && (
                        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                            <Link
                                href="/?view=pros#feed"
                                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border border-olive/25 bg-white hover:bg-sage/40 text-olive text-xs font-semibold transition"
                            >
                                Browse Verified Pros
                            </Link>
                            <Link
                                href="/post-job"
                                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                            >
                                + Post a Job
                            </Link>
                        </div>
                    )}
                </div>

                {/* Profile Pic + Online/Offline Status Directly Below Heading */}
                <div className="bg-white border border-olive/15 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <UserAvatarWithStatus
                            src={currentProfile?.avatarUrl}
                            name={myDisplayName}
                            lastSeenAt={currentProfile?.lastSeenAt}
                            size="lg"
                        />
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="font-serif font-bold text-base sm:text-lg text-charcoal truncate">
                                    {myDisplayName}
                                </p>
                                <OnlineStatusPill
                                    lastSeenAt={currentProfile?.lastSeenAt}
                                />
                                {isArtisan &&
                                    (isVerified ? (
                                        <VerifiedBadge />
                                    ) : (
                                        <Link
                                            href="/profile"
                                            className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100"
                                        >
                                            Pending Verification →
                                        </Link>
                                    ))}
                            </div>
                            <p className="text-xs text-charcoal/65 mt-0.5">
                                {isArtisan && artisanTrade
                                    ? `${artisanTrade} • `
                                    : "Customer • "}
                                {currentProfile?.suburb
                                    ? `${currentProfile.suburb}, ${currentProfile.city}`
                                    : currentProfile?.city || "South Africa"}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        {isArtisan && (
                            <Link
                                href={`/artisans/${user.uid}`}
                                className="flex-1 sm:flex-initial inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-xl border border-olive/20 bg-linen/60 hover:bg-sage/60 text-olive text-xs font-semibold transition"
                            >
                                Public Page
                            </Link>
                        )}
                        <Link
                            href="/profile"
                            className="flex-1 sm:flex-initial inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-xl border border-olive/20 bg-white hover:bg-sage/50 text-charcoal text-xs font-semibold transition"
                        >
                            Edit Profile
                        </Link>
                    </div>
                </div>

                {isArtisan && (
                    <AnimatedRatingBadge
                        rating={artisanStats.avgRating}
                        completedJobs={artisanStats.completedJobs}
                        totalReviews={artisanStats.totalReviews}
                    />
                )}

                {archivedCount > 0 && (
                    <div className="rounded-xl bg-white/80 border border-olive/15 px-4 py-2.5 text-xs text-charcoal/70">
                        Showing your <strong>7 most recent activities</strong>.{" "}
                        {archivedCount} older{" "}
                        {archivedCount === 1 ? "record is" : "records are"}{" "}
                        safely archived in SkillFinder&apos;s background
                        history.
                    </div>
                )}

                {isArtisan ? (
                    <div className="space-y-10 pt-1">
                        <section className="space-y-4">
                            <h2 className="font-serif text-lg sm:text-xl font-bold">
                                Open Customer Jobs in{" "}
                                {artisanCity || "Your Area"} (
                                {availableLocalOpenJobs.length})
                            </h2>
                            {availableLocalOpenJobs.length === 0 ? (
                                <div className="bg-white border border-olive/15 rounded-2xl p-6 text-sm text-charcoal/65">
                                    No open customer jobs in{" "}
                                    {artisanCity || "your area"} right now.
                                </div>
                            ) : (
                                availableLocalOpenJobs.map(renderOpenJobCard)
                            )}
                        </section>

                        {availableOtherOpenJobs.length > 0 && (
                            <section className="space-y-4">
                                <h2 className="font-serif text-lg sm:text-xl font-bold">
                                    Open Jobs in Other SA Areas (
                                    {availableOtherOpenJobs.length})
                                </h2>
                                {availableOtherOpenJobs.map(renderOpenJobCard)}
                            </section>
                        )}

                        <section className="space-y-4">
                            <h2 className="font-serif text-lg sm:text-xl font-bold">
                                Your Direct Requests &amp; Active Jobs (
                                {incomingOffers.length})
                            </h2>

                            {incomingOffers.length === 0 ? (
                                <div className="bg-white border border-olive/15 rounded-2xl p-6 text-sm text-charcoal/65">
                                    No direct offers or active jobs yet.
                                </div>
                            ) : (
                                incomingOffers.map((job) => {
                                    const badge = formatStatusBadge(job.status);
                                    const canCancel =
                                        job.status === "accepted" ||
                                        job.status === "awaiting_confirmation";
                                    const showCrew =
                                        job.status === "accepted" ||
                                        job.status ===
                                            "awaiting_confirmation" ||
                                        job.status === "completed";
                                    const completedLabel = formatDateTime(
                                        job.completedAt,
                                    );

                                    return (
                                        <RevealOnScroll key={job.id}>
                                            <div className="bg-white border border-olive/15 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                                                <div className="flex flex-wrap items-start justify-between gap-3">
                                                    <div className="flex items-start gap-3 min-w-0">
                                                        <UserAvatarWithStatus
                                                            src={
                                                                job.customerAvatarUrl
                                                            }
                                                            name={
                                                                job.customerName
                                                            }
                                                            lastSeenAt={
                                                                job.customerLastSeenAt
                                                            }
                                                            size="md"
                                                        />
                                                        <div className="min-w-0">
                                                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                                                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-olive bg-sage px-2.5 py-0.5 rounded-full">
                                                                    {job.trade}
                                                                </span>
                                                                {job.isSmallJob && (
                                                                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#9A631E] bg-[#C88A3B]/15 px-2.5 py-0.5 rounded-full">
                                                                        Small
                                                                        Job
                                                                    </span>
                                                                )}
                                                                <OnlineStatusPill
                                                                    lastSeenAt={
                                                                        job.customerLastSeenAt
                                                                    }
                                                                />
                                                            </div>
                                                            <h3 className="font-serif font-semibold text-base sm:text-lg break-words">
                                                                {job.title}
                                                            </h3>
                                                            <p className="text-xs text-charcoal/65 mt-0.5">
                                                                From{" "}
                                                                {
                                                                    job.customerName
                                                                }{" "}
                                                                • {job.suburb},{" "}
                                                                {job.city}
                                                            </p>
                                                            {completedLabel && (
                                                                <p className="text-[11px] font-medium text-olive mt-1">
                                                                    Completed on{" "}
                                                                    {
                                                                        completedLabel
                                                                    }
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <span
                                                        className={`text-xs font-semibold uppercase px-3 py-1 rounded-full shrink-0 ${badge.cls}`}
                                                    >
                                                        {badge.label}
                                                    </span>
                                                </div>

                                                <JobProgressTracker
                                                    status={job.status}
                                                />

                                                {showCrew && (
                                                    <CrewArrivalBanner
                                                        additionalPeopleCount={
                                                            job.additionalPeopleCount
                                                        }
                                                        crewNotes={
                                                            job.crewNotes
                                                        }
                                                    />
                                                )}

                                                <p className="text-sm text-charcoal/80">
                                                    {job.description}
                                                </p>

                                                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-olive/10">
                                                    <span className="text-sm font-semibold text-olive">
                                                        Budget: R
                                                        {job.budget ?? 0}
                                                    </span>

                                                    {job.status ===
                                                        "pending" && (
                                                        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    updatingId ===
                                                                    job.id
                                                                }
                                                                onClick={() =>
                                                                    runAndSync(
                                                                        job.id,
                                                                        async () => {
                                                                            const t =
                                                                                await user.getIdToken();
                                                                            await updateOfferStatus(
                                                                                t,
                                                                                job.id,
                                                                                "declined",
                                                                            );
                                                                        },
                                                                        "Offer declined.",
                                                                    )
                                                                }
                                                                className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold transition"
                                                            >
                                                                Decline
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    updatingId ===
                                                                        job.id ||
                                                                    !isVerified
                                                                }
                                                                onClick={() =>
                                                                    openAcceptModal(
                                                                        "direct",
                                                                        job,
                                                                    )
                                                                }
                                                                className="flex-1 sm:flex-initial min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                                                            >
                                                                Accept Offer
                                                            </button>
                                                        </div>
                                                    )}

                                                    {job.status ===
                                                        "accepted" && (
                                                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                                            {job.customerPhone && (
                                                                <a
                                                                    href={toWhatsAppUrl(
                                                                        job.customerPhone,
                                                                        job.title,
                                                                    )}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="flex-1 sm:flex-initial inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold transition"
                                                                >
                                                                    WhatsApp
                                                                </a>
                                                            )}
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    updatingId ===
                                                                    job.id
                                                                }
                                                                onClick={() =>
                                                                    runAndSync(
                                                                        job.id,
                                                                        async () => {
                                                                            const t =
                                                                                await user.getIdToken();
                                                                            await requestJobCompletion(
                                                                                t,
                                                                                job.id,
                                                                            );
                                                                        },
                                                                        "Customer notified to verify completed work!",
                                                                    )
                                                                }
                                                                className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                                                            >
                                                                Mark Work Done
                                                            </button>
                                                        </div>
                                                    )}

                                                    {job.status ===
                                                        "awaiting_confirmation" && (
                                                        <span className="text-xs font-medium text-[#9A631E]">
                                                            Waiting for customer
                                                            confirmation
                                                        </span>
                                                    )}

                                                    {job.status ===
                                                        "completed" && (
                                                        <span className="text-xs font-semibold text-olive">
                                                            {job.reviewRating
                                                                ? `Rated: ★ ${job.reviewRating}/5`
                                                                : "Verified Completed"}
                                                        </span>
                                                    )}
                                                </div>

                                                {canCancel && (
                                                    <div className="pt-1">
                                                        {confirmCancelId !==
                                                        job.id ? (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setConfirmCancelId(
                                                                        job.id,
                                                                    )
                                                                }
                                                                className="text-xs font-semibold text-red-700 hover:underline"
                                                            >
                                                                Cancel job
                                                            </button>
                                                        ) : (
                                                            <div className="flex flex-wrap items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                                                                <span className="text-xs text-red-800 font-medium">
                                                                    Confirm
                                                                    cancel?
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setConfirmCancelId(
                                                                            null,
                                                                        );
                                                                        runAndSync(
                                                                            job.id,
                                                                            async () => {
                                                                                const t =
                                                                                    await user.getIdToken();
                                                                                await cancelJob(
                                                                                    t,
                                                                                    job.id,
                                                                                );
                                                                            },
                                                                            "Job cancelled.",
                                                                        );
                                                                    }}
                                                                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                                                                >
                                                                    Yes, Cancel
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setConfirmCancelId(
                                                                            null,
                                                                        )
                                                                    }
                                                                    className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-medium"
                                                                >
                                                                    Keep
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </RevealOnScroll>
                                    );
                                })
                            )}
                        </section>
                    </div>
                ) : (
                    /* CUSTOMER VIEW */
                    <section className="space-y-4 pt-1">
                        {sentOffers.length === 0 ? (
                            <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-3">
                                <p className="text-sm text-charcoal/70">
                                    You haven&apos;t posted any jobs or sent any
                                    offers yet.
                                </p>
                                <Link
                                    href="/?view=pros#feed"
                                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-olive text-white text-xs font-semibold"
                                >
                                    Browse Verified Artisans &amp; Businesses
                                </Link>
                            </div>
                        ) : (
                            sentOffers.map((job) => {
                                const currentRating =
                                    selectedRatings[job.id] ?? 5;
                                const badge = formatStatusBadge(job.status);
                                const canConfirm =
                                    job.status === "accepted" ||
                                    job.status === "awaiting_confirmation";
                                const canCancel =
                                    job.status === "open" ||
                                    job.status === "pending" ||
                                    job.status === "accepted" ||
                                    job.status === "awaiting_confirmation";
                                const showCrew =
                                    job.status === "accepted" ||
                                    job.status === "awaiting_confirmation" ||
                                    job.status === "completed";
                                const providerDisplayName =
                                    job.artisanIsBusiness &&
                                    job.artisanBusinessName
                                        ? job.artisanBusinessName
                                        : job.artisanName || "Artisan";
                                const completedLabel = formatDateTime(
                                    job.completedAt,
                                );

                                return (
                                    <RevealOnScroll key={job.id}>
                                        <div className="bg-white border border-olive/15 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div className="flex items-start gap-3 min-w-0">
                                                    {job.assignedArtisanId ? (
                                                        <Link
                                                            href={`/artisans/${job.assignedArtisanId}`}
                                                        >
                                                            <UserAvatarWithStatus
                                                                src={
                                                                    job.artisanAvatarUrl
                                                                }
                                                                name={
                                                                    providerDisplayName
                                                                }
                                                                lastSeenAt={
                                                                    job.artisanLastSeenAt
                                                                }
                                                                size="md"
                                                            />
                                                        </Link>
                                                    ) : (
                                                        <div className="w-11 h-11 rounded-full bg-sage/60 border border-olive/20 flex items-center justify-center text-olive text-xs font-bold shrink-0">
                                                            ?
                                                        </div>
                                                    )}

                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                                            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-olive bg-sage px-2.5 py-0.5 rounded-full">
                                                                {job.trade}
                                                            </span>
                                                            {job.artisanIsVerified && (
                                                                <VerifiedBadge />
                                                            )}
                                                            {job.assignedArtisanId && (
                                                                <OnlineStatusPill
                                                                    lastSeenAt={
                                                                        job.artisanLastSeenAt
                                                                    }
                                                                />
                                                            )}
                                                        </div>
                                                        <h3 className="font-serif font-semibold text-base sm:text-lg break-words">
                                                            {job.title}
                                                        </h3>
                                                        <p className="text-xs text-charcoal/65 mt-0.5">
                                                            {job.assignedArtisanId
                                                                ? `${providerDisplayName} • `
                                                                : "Open for verified pros • "}
                                                            {job.suburb},{" "}
                                                            {job.city} • R
                                                            {job.budget ?? 0}
                                                        </p>
                                                        {completedLabel && (
                                                            <p className="text-[11px] font-medium text-olive mt-1">
                                                                Completed on{" "}
                                                                {completedLabel}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                                    {job.assignedArtisanId && (
                                                        <Link
                                                            href={`/artisans/${job.assignedArtisanId}`}
                                                            className="flex-1 sm:flex-initial inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-xl border border-olive/25 bg-white hover:bg-sage/50 text-olive text-xs font-semibold transition"
                                                        >
                                                            View Profile →
                                                        </Link>
                                                    )}
                                                    {canConfirm &&
                                                        job.artisanPhone && (
                                                            <a
                                                                href={toWhatsAppUrl(
                                                                    job.artisanPhone,
                                                                    job.title,
                                                                )}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex-1 sm:flex-initial inline-flex items-center justify-center min-h-[40px] px-4 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold transition"
                                                            >
                                                                WhatsApp
                                                            </a>
                                                        )}
                                                    <span
                                                        className={`text-xs font-semibold uppercase px-3 py-1 rounded-full ${badge.cls}`}
                                                    >
                                                        {badge.label}
                                                    </span>
                                                </div>
                                            </div>

                                            <JobProgressTracker
                                                status={job.status}
                                            />

                                            {showCrew && (
                                                <CrewArrivalBanner
                                                    additionalPeopleCount={
                                                        job.additionalPeopleCount
                                                    }
                                                    crewNotes={job.crewNotes}
                                                />
                                            )}

                                            {canConfirm && (
                                                <div className="bg-linen/70 border border-olive/15 rounded-xl p-4 space-y-3">
                                                    <p className="text-xs font-semibold text-charcoal">
                                                        Confirm completion and
                                                        rate{" "}
                                                        {providerDisplayName}:
                                                    </p>
                                                    <div className="flex items-center gap-1.5">
                                                        {[1, 2, 3, 4, 5].map(
                                                            (star) => (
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
                                                                    className={`text-2xl ${
                                                                        star <=
                                                                        currentRating
                                                                            ? "text-[#C88A3B]"
                                                                            : "text-charcoal/25"
                                                                    }`}
                                                                >
                                                                    ★
                                                                </button>
                                                            ),
                                                        )}
                                                        <span className="text-xs font-medium text-charcoal/70 ml-2">
                                                            {currentRating} / 5
                                                        </span>
                                                    </div>

                                                    <input
                                                        type="text"
                                                        value={
                                                            reviewComments[
                                                                job.id
                                                            ] || ""
                                                        }
                                                        onChange={(e) =>
                                                            setReviewComments(
                                                                (prev) => ({
                                                                    ...prev,
                                                                    [job.id]:
                                                                        e.target
                                                                            .value,
                                                                }),
                                                            )
                                                        }
                                                        placeholder="Optional short review..."
                                                        className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3.5 text-xs focus:outline-none focus:ring-2 focus:ring-olive"
                                                    />

                                                    <div className="flex flex-col sm:flex-row gap-2">
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                updatingId ===
                                                                job.id
                                                            }
                                                            onClick={() =>
                                                                runAndSync(
                                                                    job.id,
                                                                    async () => {
                                                                        const t =
                                                                            await user.getIdToken();
                                                                        await confirmJobCompletionAndRate(
                                                                            {
                                                                                idToken:
                                                                                    t,
                                                                                jobId: job.id,
                                                                                rating: currentRating,
                                                                                comment:
                                                                                    reviewComments[
                                                                                        job
                                                                                            .id
                                                                                    ] ||
                                                                                    "",
                                                                            },
                                                                        );
                                                                    },
                                                                    "Job confirmed completed and rating saved!",
                                                                )
                                                            }
                                                            className="min-h-[44px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                                                        >
                                                            Confirm Completed
                                                            &amp; Rate
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                updatingId ===
                                                                job.id
                                                            }
                                                            onClick={() =>
                                                                runAndSync(
                                                                    job.id,
                                                                    async () => {
                                                                        const t =
                                                                            await user.getIdToken();
                                                                        await confirmJobCompletionAndRate(
                                                                            {
                                                                                idToken:
                                                                                    t,
                                                                                jobId: job.id,
                                                                                rating: null,
                                                                            },
                                                                        );
                                                                    },
                                                                    "Job confirmed completed!",
                                                                )
                                                            }
                                                            className="min-h-[44px] px-3.5 rounded-xl border border-olive/25 bg-white hover:bg-sage/30 text-charcoal text-xs font-medium transition disabled:opacity-50"
                                                        >
                                                            Confirm Without
                                                            Rating
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            {job.status === "completed" &&
                                                !job.reviewRating && (
                                                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-olive/10">
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                updatingId ===
                                                                job.id
                                                            }
                                                            onClick={() =>
                                                                runAndSync(
                                                                    job.id,
                                                                    async () => {
                                                                        const t =
                                                                            await user.getIdToken();
                                                                        await submitJobReview(
                                                                            t,
                                                                            job.id,
                                                                            currentRating,
                                                                            reviewComments[
                                                                                job
                                                                                    .id
                                                                            ] ||
                                                                                "",
                                                                        );
                                                                    },
                                                                    "Thanks! Your rating has been submitted.",
                                                                )
                                                            }
                                                            className="min-h-[40px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold"
                                                        >
                                                            Rate ★{" "}
                                                            {currentRating}/5
                                                        </button>
                                                    </div>
                                                )}

                                            {canCancel && (
                                                <div className="pt-1">
                                                    {confirmCancelId !==
                                                    job.id ? (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setConfirmCancelId(
                                                                    job.id,
                                                                )
                                                            }
                                                            className="text-xs font-semibold text-red-700 hover:underline"
                                                        >
                                                            Cancel job
                                                        </button>
                                                    ) : (
                                                        <div className="flex flex-wrap items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                                                            <span className="text-xs text-red-800 font-medium">
                                                                Cancel this job?
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setConfirmCancelId(
                                                                        null,
                                                                    );
                                                                    runAndSync(
                                                                        job.id,
                                                                        async () => {
                                                                            const t =
                                                                                await user.getIdToken();
                                                                            await cancelJob(
                                                                                t,
                                                                                job.id,
                                                                            );
                                                                        },
                                                                        "Job cancelled.",
                                                                    );
                                                                }}
                                                                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                                                            >
                                                                Yes, Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setConfirmCancelId(
                                                                        null,
                                                                    )
                                                                }
                                                                className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-medium"
                                                            >
                                                                Keep
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </RevealOnScroll>
                                );
                            })
                        )}
                    </section>
                )}
            </div>

            {acceptTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4 backdrop-blur-xs">
                    <form
                        onSubmit={handleConfirmAcceptModal}
                        className="w-full max-w-md rounded-2xl bg-white border border-olive/15 p-5 sm:p-6 shadow-xl space-y-4"
                    >
                        <div>
                            <h3 className="font-serif text-lg font-bold text-charcoal">
                                Confirm Who Is Coming
                            </h3>
                            <p className="text-xs text-charcoal/70 mt-0.5">
                                {acceptTarget.job.title} •{" "}
                                {acceptTarget.job.suburb}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setBringingExtra(false)}
                                className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                                    !bringingExtra
                                        ? "border-olive bg-sage text-olive"
                                        : "border-olive/20 bg-white text-charcoal/70"
                                }`}
                            >
                                No, just me (1)
                            </button>
                            <button
                                type="button"
                                onClick={() => setBringingExtra(true)}
                                className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                                    bringingExtra
                                        ? "border-olive bg-sage text-olive"
                                        : "border-olive/20 bg-white text-charcoal/70"
                                }`}
                            >
                                Yes, bringing help
                            </button>
                        </div>

                        {bringingExtra && (
                            <div className="space-y-3 rounded-xl bg-linen/70 border border-olive/15 p-3.5">
                                <label className="block text-xs font-semibold text-charcoal">
                                    How many additional people?
                                    <input
                                        type="number"
                                        min={1}
                                        max={20}
                                        required
                                        value={extraCount}
                                        onChange={(e) =>
                                            setExtraCount(
                                                Math.min(
                                                    Math.max(
                                                        Number(
                                                            e.target.value,
                                                        ) || 1,
                                                        1,
                                                    ),
                                                    20,
                                                ),
                                            )
                                        }
                                        className="mt-1.5 w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-charcoal">
                                    Optional note for the customer
                                    <input
                                        type="text"
                                        maxLength={300}
                                        value={crewNotes}
                                        onChange={(e) =>
                                            setCrewNotes(e.target.value)
                                        }
                                        placeholder="e.g. Bringing 1 apprentice"
                                        className="mt-1.5 w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3 text-xs"
                                    />
                                </label>
                            </div>
                        )}

                        <div className="rounded-xl bg-[#C88A3B]/10 border border-[#C88A3B]/25 px-3.5 py-2.5 text-xs text-charcoal/85">
                            Customer will be notified that{" "}
                            <strong>{modalTotalPeople}</strong>{" "}
                            {modalTotalPeople === 1
                                ? "person is"
                                : "people are"}{" "}
                            arriving.
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setAcceptTarget(null)}
                                className="min-h-[44px] px-4 rounded-xl border border-olive/20 text-xs font-semibold text-charcoal/75"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                            >
                                Confirm &amp; Accept
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </main>
    );
}
