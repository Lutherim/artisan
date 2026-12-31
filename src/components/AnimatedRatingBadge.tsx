"use client";

import { useEffect, useState } from "react";

interface AnimatedRatingBadgeProps {
    rating: number;
    completedJobs: number;
    totalReviews?: number;
    label?: string;
}

export default function AnimatedRatingBadge({
    rating,
    completedJobs,
    totalReviews = 0,
    label = "Your Live Rating",
}: AnimatedRatingBadgeProps) {
    const [displayRating, setDisplayRating] = useState(0);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        if (rating <= 0) {
            setDisplayRating(0);
            return;
        }

        let frameId = 0;
        const duration = 700;
        const start = performance.now();

        function tick(now: number) {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setDisplayRating(Number((rating * eased).toFixed(1)));
            if (progress < 1) {
                frameId = requestAnimationFrame(tick);
            }
        }

        frameId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frameId);
    }, [rating]);

    const filledStars = Math.round(rating);

    return (
        <div className="bg-white border border-olive/15 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-olive">
                    {label}
                </p>
                <div className="flex items-baseline gap-2">
                    <span className="font-serif text-3xl font-bold text-charcoal tabular-nums">
                        {rating > 0 ? displayRating.toFixed(1) : "New"}
                    </span>
                    {rating > 0 && (
                        <span className="text-xs text-charcoal/55 font-medium">
                            / 5.0
                            {totalReviews > 0
                                ? ` (${totalReviews} ${totalReviews === 1 ? "review" : "reviews"})`
                                : ""}
                        </span>
                    )}
                </div>
                <p className="text-xs text-charcoal/65">
                    {completedJobs} verified{" "}
                    {completedJobs === 1 ? "completed job" : "completed jobs"}
                </p>
            </div>

            <div
                className="flex items-center gap-1"
                aria-label={`Rated ${rating} out of 5`}
            >
                {[1, 2, 3, 4, 5].map((star) => {
                    const isFilled = star <= filledStars;
                    return (
                        <span
                            key={star}
                            style={{
                                transitionDelay: `${star * 90}ms`,
                            }}
                            className={`text-2xl sm:text-3xl transition-all duration-300 transform ${
                                mounted && isFilled
                                    ? "text-[#C88A3B] scale-110 opacity-100 drop-shadow-sm"
                                    : mounted
                                      ? "text-charcoal/20 scale-100 opacity-100"
                                      : "text-charcoal/10 scale-75 opacity-0"
                            }`}
                        >
                            ★
                        </span>
                    );
                })}
            </div>
        </div>
    );
}
