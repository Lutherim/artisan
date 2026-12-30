"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("SkillFinder runtime error:", error);
    }, [error]);

    return (
        <main className="min-h-[80vh] bg-linen text-charcoal flex items-center justify-center px-4 py-12">
            <div className="max-w-md w-full bg-white border border-olive/15 rounded-2xl p-8 text-center shadow-sm space-y-5">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center font-serif text-xl font-bold">
                    !
                </div>

                <div className="space-y-2">
                    <h1 className="font-serif text-2xl font-bold">
                        Something went wrong
                    </h1>
                    <p className="text-sm text-charcoal/70 leading-relaxed">
                        We hit a temporary issue loading this page. Try again,
                        or head back to the homepage.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() => reset()}
                        className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-sm font-semibold transition"
                    >
                        Try Again
                    </button>
                    <Link
                        href="/"
                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-olive/25 bg-white hover:bg-sage/40 text-charcoal text-sm font-medium transition"
                    >
                        Back to Home
                    </Link>
                </div>
            </div>
        </main>
    );
}
