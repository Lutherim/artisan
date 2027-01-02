"use client";

import { useEffect, useState } from "react";
import RevealOnScroll from "@/components/RevealOnScroll";

export interface GalleryPortfolioItem {
    id: string | number;
    title: string;
    description: string | null;
    beforeImageUrl: string | null;
    afterImageUrl: string | null;
    videoUrl: string | null;
}

interface LightboxSlide {
    url: string;
    label: "Before" | "After";
    title: string;
    description?: string | null;
}

interface BeforeAfterGalleryProps {
    items: GalleryPortfolioItem[];
    emptyText: string;
    onDelete?: (id: string | number) => void;
}

export default function BeforeAfterGallery({
    items,
    emptyText,
    onDelete,
}: BeforeAfterGalleryProps) {
    const [slides, setSlides] = useState<LightboxSlide[]>([]);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    useEffect(() => {
        if (activeIndex === null) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setActiveIndex(null);
            if (e.key === "ArrowRight" && slides.length > 1) {
                setActiveIndex((prev) =>
                    prev === null ? 0 : (prev + 1) % slides.length,
                );
            }
            if (e.key === "ArrowLeft" && slides.length > 1) {
                setActiveIndex((prev) =>
                    prev === null
                        ? 0
                        : (prev - 1 + slides.length) % slides.length,
                );
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [activeIndex, slides.length]);

    function openItemLightbox(
        item: GalleryPortfolioItem,
        clickedLabel: "Before" | "After",
    ) {
        const itemSlides: LightboxSlide[] = [];
        if (item.beforeImageUrl) {
            itemSlides.push({
                url: item.beforeImageUrl,
                label: "Before",
                title: item.title,
                description: item.description,
            });
        }
        if (item.afterImageUrl) {
            itemSlides.push({
                url: item.afterImageUrl,
                label: "After",
                title: item.title,
                description: item.description,
            });
        }
        const idx = itemSlides.findIndex((s) => s.label === clickedLabel);
        setSlides(itemSlides);
        setActiveIndex(idx >= 0 ? idx : 0);
    }

    if (items.length === 0) {
        return (
            <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center text-sm text-charcoal/65">
                {emptyText}
            </div>
        );
    }

    const currentSlide = activeIndex !== null ? slides[activeIndex] : null;

    return (
        <>
            <div className="space-y-5">
                {items.map((item, idx) => (
                    <RevealOnScroll
                        key={item.id}
                        delayMs={Math.min(idx * 60, 180)}
                    >
                        <div className="bg-white border border-olive/15 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-serif text-lg font-bold text-charcoal">
                                        {item.title}
                                    </h3>
                                    {item.description && (
                                        <p className="text-xs sm:text-sm text-charcoal/75 mt-1">
                                            {item.description}
                                        </p>
                                    )}
                                </div>

                                {onDelete && (
                                    <button
                                        type="button"
                                        onClick={() => onDelete(item.id)}
                                        className="text-xs text-red-600 hover:underline font-semibold shrink-0"
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>

                            {(item.beforeImageUrl || item.afterImageUrl) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {item.beforeImageUrl && (
                                        <div className="space-y-1.5">
                                            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-linen text-charcoal/75 px-2.5 py-0.5 rounded-full">
                                                Before
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openItemLightbox(
                                                        item,
                                                        "Before",
                                                    )
                                                }
                                                className="group relative block w-full overflow-hidden rounded-xl border border-olive/15 focus:outline-none focus:ring-2 focus:ring-olive"
                                                aria-label={`Zoom ${item.title} before photo`}
                                            >
                                                <img
                                                    src={item.beforeImageUrl}
                                                    alt={`${item.title} before`}
                                                    className="h-56 sm:h-60 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                                />
                                                <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-charcoal/75 text-white text-[11px] font-medium px-2.5 py-1 backdrop-blur-xs">
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        className="w-3.5 h-3.5"
                                                        aria-hidden="true"
                                                    >
                                                        <circle
                                                            cx="11"
                                                            cy="11"
                                                            r="7"
                                                        />
                                                        <path d="m20 20-3.5-3.5" />
                                                        <path d="M11 8v6M8 11h6" />
                                                    </svg>
                                                    Tap to zoom
                                                </span>
                                            </button>
                                        </div>
                                    )}

                                    {item.afterImageUrl && (
                                        <div className="space-y-1.5">
                                            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-sage text-olive px-2.5 py-0.5 rounded-full">
                                                After
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openItemLightbox(
                                                        item,
                                                        "After",
                                                    )
                                                }
                                                className="group relative block w-full overflow-hidden rounded-xl border border-olive/15 focus:outline-none focus:ring-2 focus:ring-olive"
                                                aria-label={`Zoom ${item.title} after photo`}
                                            >
                                                <img
                                                    src={item.afterImageUrl}
                                                    alt={`${item.title} after`}
                                                    className="h-56 sm:h-60 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                                />
                                                <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-olive/90 text-white text-[11px] font-medium px-2.5 py-1 backdrop-blur-xs">
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        className="w-3.5 h-3.5"
                                                        aria-hidden="true"
                                                    >
                                                        <circle
                                                            cx="11"
                                                            cy="11"
                                                            r="7"
                                                        />
                                                        <path d="m20 20-3.5-3.5" />
                                                        <path d="M11 8v6M8 11h6" />
                                                    </svg>
                                                    Tap to zoom
                                                </span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {item.videoUrl && (
                                <div className="space-y-1.5">
                                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-[#C88A3B]/15 text-[#9A631E] px-2.5 py-0.5 rounded-full">
                                        Before &amp; After Video
                                    </span>
                                    <video
                                        src={item.videoUrl}
                                        controls
                                        className="w-full max-h-80 rounded-xl border border-olive/15 bg-charcoal/5"
                                    />
                                </div>
                            )}
                        </div>
                    </RevealOnScroll>
                ))}
            </div>

            {/* Full-Screen Zoom Lightbox */}
            {currentSlide && activeIndex !== null && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${currentSlide.title} ${currentSlide.label} full-screen photo`}
                    className="fixed inset-0 z-[70] bg-charcoal/92 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setActiveIndex(null);
                    }}
                >
                    <div className="w-full max-w-4xl flex items-center justify-between gap-3 text-white mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <span
                                className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full shrink-0 ${
                                    currentSlide.label === "After"
                                        ? "bg-emerald-600 text-white"
                                        : "bg-white/20 text-white"
                                }`}
                            >
                                {currentSlide.label}
                            </span>
                            <p className="font-serif text-sm sm:text-base font-semibold truncate">
                                {currentSlide.title}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setActiveIndex(null)}
                            className="min-h-[40px] min-w-[40px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-base font-bold transition"
                            aria-label="Close zoom view"
                        >
                            ✕
                        </button>
                    </div>

                    <div className="relative w-full max-w-4xl flex items-center justify-center">
                        <img
                            src={currentSlide.url}
                            alt={`${currentSlide.title} ${currentSlide.label}`}
                            className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl border border-white/15"
                        />
                    </div>

                    <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 mt-4 text-white/85">
                        <p className="text-xs sm:text-sm max-w-xl">
                            {currentSlide.description ||
                                "Tap outside or press Esc to close."}
                        </p>

                        {slides.length > 1 && (
                            <div className="flex items-center gap-2">
                                {slides.map((slide, i) => (
                                    <button
                                        key={slide.label}
                                        type="button"
                                        onClick={() => setActiveIndex(i)}
                                        className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold transition ${
                                            i === activeIndex
                                                ? "bg-white text-charcoal"
                                                : "bg-white/15 text-white hover:bg-white/25"
                                        }`}
                                    >
                                        View {slide.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
