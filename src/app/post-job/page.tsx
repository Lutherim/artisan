"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { createPublicJob, getUserRole } from "@/actions/offers";
import { uploadJobMedia } from "@/lib/upload";
import { STANDARD_TRADES, SMALL_JOB_CATEGORIES } from "@/lib/trades";
import {
    REGEX,
    validateBudgetInput,
    validateMediaFile,
    validateSALocation,
} from "@/lib/validation";
import { findCanonicalSACity, getSuburbsForCity } from "@/lib/sa-locations";
import SALocationFields from "@/components/SALocationFields";
import LoadingButton from "@/components/LoadingButton";
import LightLoader from "@/components/LightLoader";

export default function PostJobPage() {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const [authReady, setAuthReady] = useState(false);
    const [isArtisan, setIsArtisan] = useState(false);

    const [jobSize, setJobSize] = useState<"standard" | "small">("standard");
    const [title, setTitle] = useState("");
    const [trade, setTrade] = useState<string>(STANDARD_TRADES[0]);
    const [description, setDescription] = useState("");
    const [budget, setBudget] = useState("");
    const [city, setCity] = useState("Polokwane");
    const [suburb, setSuburb] = useState("Polokwane Central");
    const [mediaFile, setMediaFile] = useState<File | null>(null);

    const [budgetError, setBudgetError] = useState<string | null>(null);
    const [mediaError, setMediaError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (!currentUser) {
                setAuthReady(true);
                return;
            }
            try {
                const token = await currentUser.getIdToken();
                const role = await getUserRole(token);
                setIsArtisan(role.isArtisan);
                if (role.city) {
                    const canonical = findCanonicalSACity(role.city);
                    if (canonical) {
                        setCity(canonical);
                        const subs = getSuburbsForCity(canonical);
                        if (role.suburb && subs.includes(role.suburb)) {
                            setSuburb(role.suburb);
                        } else if (subs[0]) {
                            setSuburb(subs[0]);
                        }
                    }
                }
            } catch {
                // Keep defaults
            } finally {
                setAuthReady(true);
            }
        });
        return () => unsubscribe();
    }, []);

    function handleSizeChange(nextSize: "standard" | "small") {
        setJobSize(nextSize);
        setTrade(
            nextSize === "small" ? SMALL_JOB_CATEGORIES[0] : STANDARD_TRADES[0],
        );
    }

    function handleBudgetChange(raw: string) {
        setBudget(raw);
        if (!raw.trim()) {
            setBudgetError(null);
            return;
        }
        setBudgetError(validateBudgetInput(raw, false));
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

        const currentUser = auth.currentUser;
        if (!currentUser) {
            setError("Please sign in or create an account first.");
            return;
        }

        if (!REGEX.jobTitle.test(title.trim())) {
            setError("Job title must be between 4 and 100 characters.");
            return;
        }

        const bErr = validateBudgetInput(budget, false);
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

            const idToken = await currentUser.getIdToken();
            await createPublicJob({
                idToken,
                trade,
                isSmallJob: jobSize === "small",
                title: title.trim(),
                description: description.trim(),
                budget: budget.trim() ? Number(budget.trim()) : 0,
                city,
                suburb,
                mediaUrl,
                mediaType,
            });

            router.push("/dashboard");
            router.refresh();
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not post job. Try again.",
            );
        } finally {
            setLoading(false);
        }
    }

    if (!authReady) {
        return (
            <main className="min-h-screen bg-linen px-4 py-12">
                <LightLoader label="Preparing job form..." />
            </main>
        );
    }

    if (!user) {
        return (
            <main className="min-h-[80vh] bg-linen text-charcoal flex items-center justify-center px-4 py-12">
                <div className="max-w-md w-full bg-white border border-olive/15 rounded-2xl p-7 sm:p-8 text-center shadow-sm space-y-5">
                    <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                        Account Required
                    </span>
                    <div className="space-y-2">
                        <h1 className="font-serif text-2xl font-bold">
                            Sign in or create an account to post a job
                        </h1>
                        <p className="text-sm text-charcoal/70 leading-relaxed">
                            Creating a free customer account keeps your phone
                            number private until a verified local artisan
                            accepts your job.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                        <Link
                            href="/login"
                            className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl bg-olive hover:bg-olive-dark text-white text-sm font-semibold transition"
                        >
                            Sign In / Create Account
                        </Link>
                        <Link
                            href="/"
                            className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-olive/20 bg-white hover:bg-sage/40 text-charcoal text-sm font-medium transition"
                        >
                            Back to Home
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    if (isArtisan) {
        return (
            <main className="min-h-[80vh] bg-linen text-charcoal flex items-center justify-center px-4 py-12">
                <div className="max-w-md w-full bg-white border border-olive/15 rounded-2xl p-7 sm:p-8 text-center shadow-sm space-y-4">
                    <h1 className="font-serif text-xl font-bold">
                        Customer Account Needed to Post Jobs
                    </h1>
                    <p className="text-sm text-charcoal/70 leading-relaxed">
                        You are signed in with an artisan/business account. Open
                        My Jobs to view and accept customer-posted work in your
                        area.
                    </p>
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl bg-olive hover:bg-olive-dark text-white text-sm font-semibold transition"
                    >
                        Go to My Jobs
                    </Link>
                </div>
            </main>
        );
    }

    const activeCategories =
        jobSize === "small" ? SMALL_JOB_CATEGORIES : STANDARD_TRADES;

    return (
        <main className="min-h-screen bg-linen text-charcoal py-8 sm:py-10 px-4">
            <div className="max-w-xl mx-auto bg-white border border-olive/15 rounded-2xl shadow-sm p-5 sm:p-8 space-y-6">
                <div>
                    <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                        Public Job Board
                    </span>
                    <h1 className="font-serif text-2xl font-bold mt-2">
                        Post a Job
                    </h1>
                    <p className="text-sm text-charcoal/70 mt-1">
                        Post a full trade project or a small quick home fix—and
                        attach a photo or short video for verified local pros.
                    </p>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                        {error}
                    </div>
                )}

                <form
                    onSubmit={handleSubmit}
                    noValidate
                    className="form-enter space-y-4"
                    aria-busy={loading}
                >
                    <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-charcoal/80">
                            What kind of job is this?
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => handleSizeChange("standard")}
                                className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left transition ${
                                    jobSize === "standard"
                                        ? "border-olive bg-sage/60 text-olive"
                                        : "border-olive/20 bg-white hover:bg-linen/50 text-charcoal"
                                }`}
                            >
                                <span className="block text-xs font-semibold">
                                    Standard Trade Job
                                </span>
                                <span className="block text-[11px] text-charcoal/65">
                                    Plumbing, electrical, building...
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSizeChange("small")}
                                className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left transition ${
                                    jobSize === "small"
                                        ? "border-olive bg-sage/60 text-olive"
                                        : "border-olive/20 bg-white hover:bg-linen/50 text-charcoal"
                                }`}
                            >
                                <span className="block text-xs font-semibold">
                                    Small Quick Fix
                                </span>
                                <span className="block text-[11px] text-charcoal/65">
                                    Fix a door, unblock drain, mount TV...
                                </span>
                            </button>
                        </div>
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
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder={
                                jobSize === "small"
                                    ? "e.g. Fix bedroom door lock that won't close"
                                    : "e.g. Install new kitchen sink"
                            }
                            className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                {jobSize === "small"
                                    ? "Small Job Category"
                                    : "Trade Needed"}
                            </label>
                            <select
                                value={trade}
                                onChange={(e) => setTrade(e.target.value)}
                                className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                            >
                                {activeCategories.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                Estimated Budget (ZAR — Numbers Only)
                            </label>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={budget}
                                onChange={(e) =>
                                    handleBudgetChange(e.target.value)
                                }
                                placeholder={
                                    jobSize === "small"
                                        ? "e.g. 350"
                                        : "e.g. 1200"
                                }
                                className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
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
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                            Job Description (optional if uploading photo/video)
                        </label>
                        <textarea
                            rows={4}
                            maxLength={3000}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Explain the work needed, preferred dates, and whether you already have materials..."
                            className="w-full rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                            Photo or Short Video (JPG/PNG/MP4, max 20MB)
                        </label>
                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
                            onChange={(e) =>
                                handleFileChange(e.target.files?.[0] || null)
                            }
                            className="w-full text-xs text-charcoal/70 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold hover:file:bg-sage/80 file:cursor-pointer"
                        />
                        {mediaError && (
                            <p className="text-[11px] text-red-600 mt-1">
                                {mediaError}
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

                    <LoadingButton
                        loading={loading}
                        loadingText={
                            mediaFile
                                ? "Uploading and posting..."
                                : "Publishing job..."
                        }
                        className="w-full min-h-[46px] bg-olive hover:bg-olive-dark text-white font-semibold py-2.5 rounded-xl text-sm transition"
                    >
                        Publish Job
                    </LoadingButton>
                </form>
            </div>
        </main>
    );
}
