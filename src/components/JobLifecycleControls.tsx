"use client";

import { useState } from "react";
import { User } from "firebase/auth";
import {
    cancelJob,
    confirmJobCompletionAndRate,
    requestJobCompletion,
} from "@/actions/job-lifecycle";

interface JobLifecycleControlsProps {
    user: User;
    jobId: string | number;
    status: string;
    role: "artisan" | "customer";
    artisanName?: string | null;
    onUpdated: (nextStatus: string, ratingGiven?: number | null) => void;
}

export default function JobLifecycleControls({
    user,
    jobId,
    status,
    role,
    artisanName,
    onUpdated,
}: JobLifecycleControlsProps) {
    const [busy, setBusy] = useState(false);
    const [rating, setRating] = useState<number>(5);
    const [comment, setComment] = useState("");
    const [confirmingCancel, setConfirmingCancel] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const canCancel =
        status === "pending" ||
        status === "accepted" ||
        status === "awaiting_confirmation";

    async function handleArtisanMarkDone() {
        setBusy(true);
        setError(null);
        try {
            const token = await user.getIdToken();
            await requestJobCompletion(token, jobId as never);
            onUpdated("awaiting_confirmation");
        } catch (err: unknown) {
            setError(
                err instanceof Error ? err.message : "Could not update job.",
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleCustomerConfirm(includeRating: boolean) {
        setBusy(true);
        setError(null);
        try {
            const token = await user.getIdToken();
            await confirmJobCompletionAndRate({
                idToken: token,
                jobId: jobId as never,
                rating: includeRating ? rating : null,
                comment: includeRating ? comment : undefined,
            });
            onUpdated("completed", includeRating ? rating : null);
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not confirm completion.",
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleCancel() {
        setBusy(true);
        setError(null);
        try {
            const token = await user.getIdToken();
            await cancelJob(token, jobId as never);
            setConfirmingCancel(false);
            onUpdated("cancelled");
        } catch (err: unknown) {
            setError(
                err instanceof Error ? err.message : "Could not cancel job.",
            );
        } finally {
            setBusy(false);
        }
    }

    if (
        status === "completed" ||
        status === "declined" ||
        status === "cancelled"
    ) {
        return null;
    }

    return (
        <div className="space-y-3 pt-2">
            {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                </p>
            )}

            {/* Artisan Action: Request Customer Confirmation */}
            {role === "artisan" && status === "accepted" && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={handleArtisanMarkDone}
                    className="min-h-[44px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                >
                    {busy
                        ? "Sending..."
                        : "Mark Work Done (Ask Customer to Confirm)"}
                </button>
            )}

            {role === "artisan" && status === "awaiting_confirmation" && (
                <div className="text-xs font-medium text-[#C88A3B] bg-[#C88A3B]/10 border border-[#C88A3B]/25 rounded-xl px-3.5 py-2.5">
                    Waiting for the customer to confirm completion and submit
                    their rating.
                </div>
            )}

            {/* Customer Action: Verify Real Completion + Rate */}
            {role === "customer" &&
                (status === "accepted" ||
                    status === "awaiting_confirmation") && (
                    <div className="bg-linen/70 border border-olive/15 rounded-xl p-4 space-y-3">
                        <p className="text-xs font-semibold text-charcoal">
                            {status === "awaiting_confirmation"
                                ? `${artisanName || "Your artisan"} marked this job done. Confirm completion and rate their work:`
                                : `Once ${artisanName || "your artisan"} finishes the job, confirm and rate below:`}
                        </p>

                        <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    onClick={() => setRating(star)}
                                    className={`text-2xl transition-transform hover:scale-110 ${
                                        star <= rating
                                            ? "text-[#C88A3B]"
                                            : "text-charcoal/25"
                                    }`}
                                    aria-label={`Rate ${star} stars`}
                                >
                                    ★
                                </button>
                            ))}
                            <span className="text-xs font-medium text-charcoal/70 ml-2">
                                {rating} / 5
                            </span>
                        </div>

                        <input
                            type="text"
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Optional short review (e.g. Punctual and neat work)"
                            className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3.5 text-xs focus:outline-none focus:ring-2 focus:ring-olive"
                        />

                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleCustomerConfirm(true)}
                                className="min-h-[44px] px-4 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition disabled:opacity-50"
                            >
                                {busy
                                    ? "Saving..."
                                    : "Confirm Completed & Submit Rating"}
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleCustomerConfirm(false)}
                                className="min-h-[44px] px-3.5 rounded-xl border border-olive/25 bg-white hover:bg-sage/30 text-charcoal text-xs font-medium transition disabled:opacity-50"
                            >
                                Confirm Without Rating
                            </button>
                        </div>
                    </div>
                )}

            {/* Cancel Option for Both Parties (Even After Accepted) */}
            {canCancel && (
                <div className="pt-1">
                    {!confirmingCancel ? (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmingCancel(true)}
                            className="text-xs font-semibold text-red-700 hover:underline"
                        >
                            Didn&apos;t agree? Cancel this job
                        </button>
                    ) : (
                        <div className="flex flex-wrap items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                            <span className="text-xs text-red-800 font-medium">
                                Cancel this job? This cannot be undone.
                            </span>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={handleCancel}
                                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition disabled:opacity-50"
                            >
                                {busy ? "Cancelling..." : "Yes, Cancel Job"}
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmingCancel(false)}
                                className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-medium"
                            >
                                Keep Job
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
