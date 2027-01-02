import Link from "next/link";
import RevealOnScroll from "@/components/RevealOnScroll";

interface VerificationGuideProps {
    compact?: boolean;
}

const STEPS = [
    {
        step: "01",
        title: "Create Your Pro or Business Profile",
        body: "Register as an Artisan or Trade Business, choose your real South African town, list all trades you cover, and upload at least 2 real before-and-after photos.",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
                aria-hidden="true"
            >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M19 8v6M16 11h6" />
            </svg>
        ),
    },
    {
        step: "02",
        title: "Submit ID & Proof of Trade",
        body: "Send a clear SA ID photo, a quick selfie holding your ID, and proof of address (plus CIPC COR14.3 for registered businesses or trade certificates if applicable).",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
                aria-hidden="true"
            >
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <circle cx="8" cy="12" r="2" />
                <path d="M14 10h4M14 14h4" />
            </svg>
        ),
    },
    {
        step: "03",
        title: "Fast Legitimacy Review",
        body: "Our team verifies your identity, active WhatsApp contact, and genuine work photos so households know they are hiring a real local professional.",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
                aria-hidden="true"
            >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
                <path d="m8.5 11.5 1.8 1.8 3.7-3.8" />
            </svg>
        ),
    },
    {
        step: "04",
        title: "Go Live With Your Verified Badge",
        body: "Once approved, your Verified shield unlocks immediately—putting you live on the customer feed to receive direct offers and claim open jobs in your area.",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
                aria-hidden="true"
            >
                <path d="M12 3 5 6v6c0 5 3.5 8 7 9 3.5-1 7-4 7-9V6l-7-3Z" />
                <path d="m9 12 2 2 4-4" />
            </svg>
        ),
    },
];

export default function VerificationGuide({
    compact = false,
}: VerificationGuideProps) {
    return (
        <section
            id="get-verified"
            className={
                compact
                    ? "rounded-2xl bg-olive text-linen p-5 sm:p-6 shadow-sm space-y-5"
                    : "w-full bg-olive text-linen py-14 sm:py-16 px-4 sm:px-8"
            }
        >
            <div
                className={
                    compact ? "space-y-5" : "max-w-5xl mx-auto space-y-8"
                }
            >
                <RevealOnScroll>
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div className="space-y-2 max-w-2xl">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 text-sage px-3 py-1 rounded-full">
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    className="w-3.5 h-3.5 text-emerald-300"
                                    aria-hidden="true"
                                >
                                    <path
                                        fillRule="evenodd"
                                        d="M8.603 3.799A4.49 4.49 0 0 1 12 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 0 1 3.498 1.307 4.491 4.491 0 0 1 1.307 3.497A4.49 4.49 0 0 1 21.75 12a4.49 4.49 0 0 1-1.549 3.397 4.491 4.491 0 0 1-1.307 3.497 4.491 4.491 0 0 1-3.497 1.307A4.49 4.49 0 0 1 12 21.75a4.49 4.49 0 0 1-3.397-1.549 4.49 4.49 0 0 1-3.498-1.306 4.491 4.491 0 0 1-1.307-3.498A4.49 4.49 0 0 1 2.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 0 1 1.307-3.497 4.49 4.49 0 0 1 3.497-1.307Zm7.007 6.387a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z"
                                        clipRule="evenodd"
                                    />
                                </svg>
                                How to Get Verified
                            </span>
                            <h2
                                className={`font-serif font-bold tracking-tight ${
                                    compact
                                        ? "text-xl sm:text-2xl"
                                        : "text-2xl sm:text-3xl"
                                }`}
                            >
                                Earn Your Verified Badge in 4 Simple Steps
                            </h2>
                            <p className="text-xs sm:text-sm text-linen/80 leading-relaxed">
                                Only verified artisans and registered trade
                                businesses appear on the public SkillFinder
                                feed—giving customers real confidence to hire
                                you.
                            </p>
                        </div>

                        {!compact && (
                            <Link
                                href="/login"
                                className="w-full md:w-auto inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#C88A3B] hover:bg-[#b57a2f] text-white text-xs sm:text-sm font-semibold transition shadow-sm shrink-0"
                            >
                                Register &amp; Get Verified →
                            </Link>
                        )}
                    </div>
                </RevealOnScroll>

                <div
                    className={`grid grid-cols-1 ${
                        compact
                            ? "sm:grid-cols-2"
                            : "sm:grid-cols-2 lg:grid-cols-4"
                    } gap-4`}
                >
                    {STEPS.map((item, idx) => (
                        <RevealOnScroll key={item.step} delayMs={idx * 70}>
                            <div className="h-full rounded-2xl bg-white/10 border border-white/15 p-4 sm:p-5 space-y-3 backdrop-blur-xs">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="w-10 h-10 rounded-xl bg-white/15 text-[#F4D09B] flex items-center justify-center shrink-0">
                                        {item.icon}
                                    </span>
                                    <span className="text-xs font-bold tracking-widest text-sage/75">
                                        STEP {item.step}
                                    </span>
                                </div>
                                <h3 className="font-serif font-bold text-base text-white leading-snug">
                                    {item.title}
                                </h3>
                                <p className="text-xs text-linen/80 leading-relaxed">
                                    {item.body}
                                </p>
                            </div>
                        </RevealOnScroll>
                    ))}
                </div>
            </div>
        </section>
    );
}
