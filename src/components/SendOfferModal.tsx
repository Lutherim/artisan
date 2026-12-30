"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { sendDirectOffer } from "@/actions/offers";
import { uploadJobMedia } from "@/lib/upload";
import LoadingButton from "@/components/LoadingButton";

interface SendOfferModalProps {
    artisanId: string;
    artisanName: string;
    artisanTrade: string;
    defaultCity: string;
    defaultSuburb: string;
}

export default function SendOfferModal({
    artisanId,
    artisanName,
    artisanTrade,
    defaultCity,
    defaultSuburb,
}: SendOfferModalProps) {
    const [open, setOpen] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [budget, setBudget] = useState("");
    const [city, setCity] = useState(defaultCity);
    const [suburb, setSuburb] = useState(defaultSuburb);
    const [mediaFile, setMediaFile] = useState<File | null>(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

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

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);

        const currentUser = auth.currentUser;
        if (!currentUser) {
            setError("Please sign in first to send a direct offer.");
            return;
        }

        if (!description.trim() && !mediaFile) {
            setError("Please write a description or attach a photo/video.");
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
            await sendDirectOffer({
                idToken,
                artisanId,
                trade: artisanTrade,
                title,
                description,
                budget: Number(budget) || 0,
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

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setOpen(true);
                    setSuccess(false);
                    setError(null);
                }}
                className="w-full sm:w-auto bg-olive hover:bg-olive-dark text-white font-medium px-6 py-3 rounded-xl text-sm transition shadow-sm"
            >
                Send Direct Offer
            </button>

            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !loading) setOpen(false);
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="send-offer-title"
                        className="modal-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-olive/15 bg-white p-6 shadow-xl space-y-5"
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <h2 id="send-offer-title" className="text-lg font-bold text-charcoal">
                                    Send Offer to {artisanName}
                                </h2>
                                <p className="text-xs text-charcoal/65 mt-0.5">
                                    Your phone number and exact address stay
                                    hidden until they accept.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="text-charcoal/50 hover:text-charcoal text-lg leading-none"
                            >
                                ✕
                            </button>
                        </div>

                        {success ? (
                            <div className="bg-sage/60 border border-olive/20 rounded-xl p-5 text-center space-y-3">
                                <p className="font-semibold text-olive">
                                    Offer sent to {artisanName}!
                                </p>
                                <p className="text-xs text-charcoal/75">
                                    They will review your job details and
                                    respond shortly.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    className="bg-olive text-white text-xs font-medium px-4 py-2 rounded-lg"
                                >
                                    Done
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="form-enter space-y-4" aria-busy={loading}>
                                {error && (
                                    <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3.5 py-2.5">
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

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Job Title
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={title}
                                        onChange={(e) =>
                                            setTitle(e.target.value)
                                        }
                                        placeholder="e.g. Fix leaking kitchen pipe"
                                        className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Job Description (optional if uploading
                                        photo/video)
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={description}
                                        onChange={(e) =>
                                            setDescription(e.target.value)
                                        }
                                        placeholder="Describe the work needed, preferred dates, and any materials..."
                                        className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Photo or Short Video (Optional, max
                                        20MB)
                                    </label>
                                    <input
                                        type="file"
                                        accept="image/*,video/*"
                                        onChange={(e) =>
                                            setMediaFile(
                                                e.target.files?.[0] || null,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold hover:file:bg-sage/80"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Estimated Budget (ZAR)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        value={budget}
                                        onChange={(e) =>
                                            setBudget(e.target.value)
                                        }
                                        placeholder="e.g. 850"
                                        className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                            City
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={city}
                                            onChange={(e) =>
                                                setCity(e.target.value)
                                            }
                                            className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                            Suburb
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={suburb}
                                            onChange={(e) =>
                                                setSuburb(e.target.value)
                                            }
                                            className="w-full rounded-lg border border-olive/20 bg-linen/40 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setOpen(false)}
                                        className="px-4 py-2 rounded-lg border border-olive/20 text-xs font-medium text-charcoal/75 hover:bg-sage/40"
                                    >
                                        Cancel
                                    </button>
                                    <LoadingButton
                                        loading={loading}
                                        loadingText={mediaFile ? "Uploading and sending..." : "Sending offer..."}
                                        className="min-h-10 px-5 py-2 rounded-lg bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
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
