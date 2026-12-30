import Link from "next/link";

export default function NotFound() {
    return (
        <main className="min-h-[80vh] bg-linen text-charcoal flex items-center justify-center px-4 py-12">
            <div className="max-w-md w-full bg-white border border-olive/15 rounded-2xl p-8 text-center shadow-sm space-y-5">
                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-olive bg-sage px-3 py-1 rounded-full">
                    404 • Page Not Found
                </span>

                <div className="space-y-2">
                    <h1 className="font-serif text-2xl font-bold">
                        We couldn&apos;t find that page
                    </h1>
                    <p className="text-sm text-charcoal/70 leading-relaxed">
                        The artisan profile or link you opened may have moved or
                        no longer exists.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <Link
                        href="/"
                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-sm font-semibold transition"
                    >
                        Browse Artisans
                    </Link>
                    <Link
                        href="/dashboard"
                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-olive/25 bg-white hover:bg-sage/40 text-charcoal text-sm font-medium transition"
                    >
                        Go to Dashboard
                    </Link>
                </div>
            </div>
        </main>
    );
}
