"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getUserRole, sendDirectOffer } from "@/actions/offers";
import { uploadJobMedia } from "@/lib/upload";
import { SMALL_JOB_CATEGORIES, isSmallJobTrade } from "@/lib/trades";
import {
    REGEX,
    validateBudgetInput,
    validateMediaFile,
    validateSALocation,
} from "@/lib/validation";
import SALocationFields from "@/components/SALocationFields";
import LoadingButton from "@/components/LoadingButton";

interface SendOfferModalProps {
    artisanId: string;
    artisanName: string;
    artisanTrade: string;
    additionalTrades?: string[];
    defaultCity: string;
    defaultSuburb: string;
    isVerified?: boolean;
}

export default function SendOfferModal({
    artisanId,
    artisanName,
    artisanTrade,
    additionalTrades = [],
    defaultCity,
    defaultSuburb,
    isVerified = true,
}: SendOfferModalProps) {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [authChecked, setAuthChecked] = useState(false);
    const [viewerIsArtisan, setViewerIsArtisan] = useState(false);

    const providerTrades = Array.from(
        new Set([artisanTrade, ...additionalTrades].filter(Boolean)),
    );

    const [open, setOpen] = useState(false);
    const [jobType, setJobType] = useState<"standard" | "small">(
        isSmallJobTrade(artisanTrade) ? "small" : "standard",
    );
    const [selectedTrade, setSelectedTrade] = useState(artisanTrade);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [budget, setBudget] = useState("");
    const [city, setCity] = useState(defaultCity);
    const [suburb, setSuburb] = useState(defaultSuburb);
    const [mediaFile, setMediaFile] = useState<File | null>(null);

    const [budgetError, setBudgetError] = useState<string | null>(null);
    const [mediaError, setMediaError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            setCurrentUser(user);
            if (!user) {
                setViewerIsArtisan(false);
                setAuthChecked(true);
                return;
            }
            try {
                const token = await user.getIdToken();
                const role = await getUserRole(token);
                setViewerIsArtisan(role.isArtisan);
            } catch {
                setViewerIsArtisan(false);
            } finally {
                setAuthChecked(true);
            }
        });
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        if (!open) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !loading) setOpen(false);
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, loading]);

    function handleJobTypeSwitch(nextType: "standard" | "small") {
        setJobType(nextType);
        if (nextType === "small") {
            setSelectedTrade(
                isSmallJobTrade(selectedTrade)
                    ? selectedTrade
                    : SMALL_JOB_CATEGORIES[0],
            );
        } else {
            setSelectedTrade(artisanTrade);
        }
    }

    function handleBudgetChange(raw: string) {
        setBudget(raw);
        if (!raw.trim()) {
            setBudgetError(null);
            return;
        }
        setBudgetError(validateBudgetInput(raw, true));
    }

    function handleFileChange(file: File | null) {
        setMediaError(null);
        if (!file) {
            setMediaFile(null);
            return;
        }
        const fileErr = validateMediaFile(file, "imageOrVideo", 20);
        if (fileErr) {
            setMediaFile(null);
            setMediaError(fileErr);
            return;
        }
        setMediaFile(file);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);

        const activeUser = auth.currentUser;
        if (!activeUser) {
            setError("Please sign in or create a customer account first.");
            return;
        }
        if (activeUser.uid === artisanId) {
            setError("You cannot employ yourself.");
            return;
        }
        if (!REGEX.jobTitle.test(title.trim())) {
            setError("Job title must be between 4 and 100 characters.");
            return;
        }

        const bErr = validateBudgetInput(budget, true);
        if (bErr) {
            setBudgetError(bErr);
            setError(bErr);
            return;
        }

        const fErr = validateMediaFile(mediaFile, "imageOrVideo", 20);
        if (fErr) {
            setMediaError(fErr);
            setError(fErr);
            return;
        }

        if (!description.trim() && !mediaFile) {
            setError("Please write a description or attach a photo/video.");
            return;
        }

        const locErr = validateSALocation(city, suburb);
        if (locErr) {
            setError(locErr);
            return;
        }

        setLoading(true);
        try {
            let mediaUrl: string | null = null;
            let mediaType: "image" | "video" | null = null;

            if (mediaFile) {
                const uploaded = await uploadJobMedia(mediaFile);
                mediaUrl = uploaded.url;
                mediaType = uploaded.type;
            }

            const idToken = await activeUser.getIdToken();
            await sendDirectOffer({
                idToken,
                artisanId,
                trade: selectedTrade,
                isSmallJob: jobType === "small",
                title: title.trim(),
                description: description.trim(),
                budget: Number(budget.trim()),
                city,
                suburb,
                mediaUrl,
                mediaType,
            });

            setSuccess(true);
            setTitle("");
            setDescription("");
            setBudget("");
            setMediaFile(null);
            setBudgetError(null);
            setMediaError(null);
            router.refresh();
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not send offer. Try again.",
            );
        } finally {
            setLoading(false);
        }
    }

    if (currentUser?.uid === artisanId) {
        return (
            <Link
                href="/profile"
                className="inline-flex items-center justify-center w-full sm:w-auto min-h-[44px] border border-olive/30 bg-sage/60 hover:bg-sage text-olive font-semibold px-5 py-2.5 rounded-xl text-sm transition"
            >
                Edit Your Public Profile
            </Link>
        );
    }

    if (!isVerified) {
        return (
            <span className="inline-flex items-center justify-center w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                Pending SkillFinder Verification
            </span>
        );
    }

    if (currentUser && viewerIsArtisan) {
        return (
            <span className="inline-flex items-center justify-center w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-linen border border-olive/15 text-xs font-medium text-charcoal/70">
                Customer account required to hire
            </span>
        );
    }

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setOpen(true);
                    setSuccess(false);
                    setError(null);
                }}
                className="w-full sm:w-auto min-h-[44px] bg-olive hover:bg-olive-dark text-white font-semibold px-6 py-2.5 rounded-xl text-sm transition shadow-sm"
            >
                Send Direct Offer
            </button>

            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !loading) {
                            setOpen(false);
                        }
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="send-offer-title"
                        className="modal-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-olive/15 bg-white p-5 sm:p-6 shadow-xl space-y-5"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2
                                    id="send-offer-title"
                                    className="font-serif text-lg font-bold text-charcoal"
                                >
                                    Send Offer to {artisanName}
                                </h2>
                                <p className="text-xs text-charcoal/65 mt-0.5">
                                    Your phone number stays hidden until they
                                    accept.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="text-charcoal/50 hover:text-charcoal text-lg leading-none p-1"
                                aria-label="Close modal"
                            >
                                ✕
                            </button>
                        </div>

                        {authChecked && !currentUser ? (
                            <div className="rounded-2xl bg-linen/70 border border-olive/15 p-5 text-center space-y-4">
                                <div className="space-y-1.5">
                                    <p className="font-serif font-bold text-base text-charcoal">
                                        Sign in or create an account first
                                    </p>
                                    <p className="text-xs text-charcoal/70 leading-relaxed">
                                        Create a free customer account so{" "}
                                        {artisanName} can accept your job and
                                        chat with you directly on WhatsApp.
                                    </p>
                                </div>
                                <div className="flex flex-col sm:flex-row gap-2.5">
                                    <Link
                                        href="/login"
                                        className="flex-1 inline-flex items-center justify-center min-h-[44px] rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                                    >
                                        Sign In / Create Account
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => setOpen(false)}
                                        className="min-h-[44px] px-4 rounded-xl border border-olive/20 text-xs font-semibold text-charcoal/75 hover:bg-sage/40"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : success ? (
                            <div className="bg-sage/60 border border-olive/20 rounded-xl p-5 text-center space-y-3">
                                <p className="font-semibold text-olive">
                                    Offer sent to {artisanName}!
                                </p>
                                <p className="text-xs text-charcoal/75">
                                    Track the status and live online dot inside
                                    My Requests.
                                </p>
                                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                                    <Link
                                        href="/dashboard"
                                        className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-lg bg-olive hover:bg-olive-dark text-white text-xs font-semibold"
                                    >
                                        View My Requests
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => setOpen(false)}
                                        className="min-h-[40px] px-4 rounded-lg border border-olive/25 bg-white text-charcoal text-xs font-semibold"
                                    >
                                        Done
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSubmit}
                                noValidate
                                className="form-enter space-y-4"
                                aria-busy={loading}
                            >
                                {error && (
                                    <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3.5 py-2.5">
                                        {error}
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label className="block text-xs font-medium text-charcoal/80">
                                        Job Size &amp; Service
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleJobTypeSwitch("standard")
                                            }
                                            className={`min-h-[40px] py-2 px-3 rounded-lg border text-xs font-semibold transition ${
                                                jobType === "standard"
                                                    ? "border-olive bg-sage text-olive"
                                                    : "border-olive/20 text-charcoal/70 hover:bg-linen"
                                            }`}
                                        >
                                            Standard Trade
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleJobTypeSwitch("small")
                                            }
                                            className={`min-h-[40px] py-2 px-3 rounded-lg border text-xs font-semibold transition ${
                                                jobType === "small"
                                                    ? "border-olive bg-sage text-olive"
                                                    : "border-olive/20 text-charcoal/70 hover:bg-linen"
                                            }`}
                                        >
                                            Small Quick Fix
                                        </button>
                                    </div>

                                    {jobType === "small" ? (
                                        <select
                                            value={selectedTrade}
                                            onChange={(e) =>
                                                setSelectedTrade(e.target.value)
                                            }
                                            className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                        >
                                            {SMALL_JOB_CATEGORIES.map((cat) => (
                                                <option key={cat} value={cat}>
                                                    {cat}
                                                </option>
                                            ))}
                                        </select>
                                    ) : (
                                        providerTrades.length > 1 && (
                                            <select
                                                value={selectedTrade}
                                                onChange={(e) =>
                                                    setSelectedTrade(
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                            >
                                                {providerTrades.map((t) => (
                                                    <option key={t} value={t}>
                                                        {t}
                                                    </option>
                                                ))}
                                            </select>
                                        )
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Job Title *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        maxLength={100}
                                        value={title}
                                        onChange={(e) =>
                                            setTitle(e.target.value)
                                        }
                                        placeholder={
                                            jobType === "small"
                                                ? "e.g. Unblock kitchen sink drain"
                                                : "e.g. Fix leaking kitchen pipe"
                                        }
                                        className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Job Description (optional if uploading
                                        photo/video)
                                    </label>
                                    <textarea
                                        rows={3}
                                        maxLength={3000}
                                        value={description}
                                        onChange={(e) =>
                                            setDescription(e.target.value)
                                        }
                                        placeholder="Describe the work needed, preferred dates, and materials..."
                                        className="w-full rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Photo or Short Video (JPG/PNG/MP4, max
                                        20MB)
                                    </label>
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
                                        onChange={(e) =>
                                            handleFileChange(
                                                e.target.files?.[0] || null,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold hover:file:bg-sage/80 file:cursor-pointer"
                                    />
                                    {mediaError && (
                                        <p className="text-[11px] text-red-600 mt-1">
                                            {mediaError}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Estimated Budget (ZAR — Numbers Only) *
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        required
                                        value={budget}
                                        onChange={(e) =>
                                            handleBudgetChange(e.target.value)
                                        }
                                        placeholder="e.g. 650"
                                        className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2 text-sm focus:outline-none focus:ring-2 ${
                                            budgetError
                                                ? "border-red-400 bg-red-50/40 focus:ring-red-400"
                                                : "border-olive/20 bg-linen/40 focus:ring-olive"
                                        }`}
                                    />
                                    {budgetError && (
                                        <p className="text-[11px] text-red-600 mt-1">
                                            {budgetError}
                                        </p>
                                    )}
                                </div>

                                <SALocationFields
                                    city={city}
                                    suburb={suburb}
                                    onCityChange={setCity}
                                    onSuburbChange={setSuburb}
                                    disabled={loading}
                                />

                                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setOpen(false)}
                                        className="min-h-[44px] px-4 py-2 rounded-xl border border-olive/20 text-xs font-semibold text-charcoal/75 hover:bg-sage/40"
                                    >
                                        Cancel
                                    </button>
                                    <LoadingButton
                                        loading={loading}
                                        loadingText={
                                            mediaFile
                                                ? "Uploading and sending..."
                                                : "Sending offer..."
                                        }
                                        className="min-h-[44px] px-5 py-2 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                                    >
                                        Send Offer
                                    </LoadingButton>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
