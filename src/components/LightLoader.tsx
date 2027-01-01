interface LightLoaderProps {
    label?: string;
}

export default function LightLoader({
    label = "Loading SkillFinder...",
}: LightLoaderProps) {
    return (
        <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center py-12 px-4 text-center"
        >
            <div className="relative flex items-center justify-center w-12 h-12 rounded-2xl bg-white border border-olive/15 shadow-sm">
                <span
                    aria-hidden="true"
                    className="w-6 h-6 rounded-full border-2 border-sage border-t-olive animate-spin"
                />
            </div>
            <p className="mt-3 text-xs font-medium tracking-wide text-olive/85">
                {label}
            </p>
        </div>
    );
}

export function JobCardSkeletonList({ count = 3 }: { count?: number }) {
    return (
        <div className="space-y-4 animate-pulse" aria-hidden="true">
            {Array.from({ length: count }).map((_, idx) => (
                <div
                    key={idx}
                    className="bg-white border border-olive/10 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
                >
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-full bg-sage/60 shrink-0" />
                            <div className="space-y-2">
                                <div className="h-3.5 w-40 rounded-full bg-linen" />
                                <div className="h-2.5 w-28 rounded-full bg-linen/80" />
                            </div>
                        </div>
                        <div className="h-6 w-20 rounded-full bg-sage/50" />
                    </div>
                    <div className="space-y-2">
                        <div className="h-3 w-full rounded-full bg-linen/90" />
                        <div className="h-3 w-3/4 rounded-full bg-linen/70" />
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-olive/10">
                        <div className="h-3.5 w-24 rounded-full bg-sage/60" />
                        <div className="h-9 w-28 rounded-xl bg-sage/70" />
                    </div>
                </div>
            ))}
        </div>
    );
}
