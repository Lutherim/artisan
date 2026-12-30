export default function Loading() {
    return (
        <main
            className="min-h-screen bg-linen px-4 py-10"
            role="status"
            aria-live="polite"
            aria-label="Loading SkillFinder"
        >
            <div className="mx-auto max-w-6xl space-y-7">
                <div className="space-y-3">
                    <div className="skeleton-shimmer h-7 w-44 rounded-lg bg-sage" />
                    <div className="skeleton-shimmer h-10 w-3/4 max-w-xl rounded-xl bg-sage/80" />
                    <div className="skeleton-shimmer h-4 w-full max-w-md rounded bg-sage/60" />
                </div>
                <div className="skeleton-shimmer h-16 rounded-2xl border border-olive/10 bg-white" />
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3, 4, 5, 6].map((item) => (
                        <div
                            key={item}
                            className="overflow-hidden rounded-2xl border border-olive/10 bg-white"
                        >
                            <div className="skeleton-shimmer aspect-[16/10] bg-sage/80" />
                            <div className="space-y-3 p-5">
                                <div className="skeleton-shimmer h-5 w-2/3 rounded bg-sage/80" />
                                <div className="skeleton-shimmer h-4 w-1/3 rounded-full bg-sage/60" />
                                <div className="skeleton-shimmer h-4 w-full rounded bg-sage/50" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            <span className="sr-only">Loading content…</span>
        </main>
    );
}
