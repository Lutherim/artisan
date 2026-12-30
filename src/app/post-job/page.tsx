"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { createPublicJob } from "@/actions/offers";
import { uploadJobMedia } from "@/lib/upload";
import LoadingButton from "@/components/LoadingButton";

const TRADES = [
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

export default function PostJobPage() {
    const router = useRouter();
    const [title, setTitle] = useState("");
    const [trade, setTrade] = useState(TRADES[0]);
    const [description, setDescription] = useState("");
    const [budget, setBudget] = useState("");
    const [city, setCity] = useState("");
    const [suburb, setSuburb] = useState("");
    const [mediaFile, setMediaFile] = useState<File | null>(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);

        const currentUser = auth.currentUser;
        if (!currentUser) {
            setError("Please sign in first to post a job.");
            return;
        }

        if (!description.trim() && !mediaFile) {
            setError("Please write a description or attach a photo/video.");
            return;
        }
        if (!title.trim() || !city.trim() || !suburb.trim()) {
            setError("Please complete the job title and location.");
            return;
        }
        if (budget.trim() && (!Number.isFinite(Number(budget)) || Number(budget) < 0)) {
            setError("Enter a valid budget amount.");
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
                title,
                description,
                budget: Number(budget) || 0,
                city,
                suburb,
                mediaUrl,
                mediaType,
            });

            router.push("/dashboard");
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

    return (
        <main className="min-h-screen bg-linen text-charcoal py-10 px-4">
            <div className="max-w-xl mx-auto bg-white border border-olive/15 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
                <div>
                    <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                        Public Job Board
                    </span>
                    <h1 className="text-2xl font-bold mt-2">Post a Job</h1>
                    <p className="text-sm text-charcoal/70 mt-1">
                        Describe what you need done—or simply upload a photo or
                        short video of the issue.
                    </p>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
                        {error}{" "}
                        {error.includes("sign in") && (
                            <Link
                                href="/login"
                                className="underline font-semibold"
                            >
                                Go to Sign In
                            </Link>
                        )}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="form-enter space-y-4" aria-busy={loading}>
                    <div>
                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                            Job Title
                        </label>
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Install new kitchen sink"
                            className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                Trade Needed
                            </label>
                            <select
                                value={trade}
                                onChange={(e) => setTrade(e.target.value)}
                                className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                            >
                                {TRADES.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                Estimated Budget (ZAR)
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={budget}
                                onChange={(e) => setBudget(e.target.value)}
                                placeholder="e.g. 1200"
                                className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                            Job Description (optional if uploading photo/video)
                        </label>
                        <textarea
                            rows={4}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Explain the work needed, preferred dates, and whether you already have materials..."
                            className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                            Photo or Short Video (Optional, max 20MB)
                        </label>
                        <input
                            type="file"
                            accept="image/*,video/*"
                            onChange={(e) =>
                                setMediaFile(e.target.files?.[0] || null)
                            }
                            className="w-full text-xs text-charcoal/70 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold hover:file:bg-sage/80"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                City / Town
                            </label>
                            <input
                                type="text"
                                required
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                placeholder="e.g. Polokwane"
                                className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                Suburb / Area
                            </label>
                            <input
                                type="text"
                                required
                                value={suburb}
                                onChange={(e) => setSuburb(e.target.value)}
                                placeholder="e.g. Seshego"
                                className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                            />
                        </div>
                    </div>

                    <LoadingButton
                        loading={loading}
                        loadingText={mediaFile ? "Uploading and posting..." : "Publishing job..."}
                        className="w-full min-h-11 bg-olive hover:bg-olive-dark text-white font-semibold py-2.5 rounded-xl text-sm transition"
                    >
                        Publish Job
                    </LoadingButton>
                </form>
            </div>
        </main>
    );
}
