import Link from "next/link";

const CONTACT_NUMBERS = [
    { label: "Support / WhatsApp", display: "0672893092", raw: "0727943764" },
    // Add a second number below if needed, or delete this line:
    // { label: "Alternative Line", display: "071 000 0000", raw: "0710000000" },
];

function toWhatsAppLink(rawPhone: string) {
    const digits = rawPhone.replace(/\D/g, "");
    const formatted = digits.startsWith("0") ? `27${digits.slice(1)}` : digits;
    const msg = encodeURIComponent("Hi SkillFinder! I need help with the app.");
    return `https://wa.me/${formatted}?text=${msg}`;
}

export default function Footer() {
    return (
        <footer className="bg-white border-t border-olive/15 text-charcoal mt-12">
            <div className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
                <div className="space-y-2">
                    <p className="font-serif text-lg font-bold text-olive">
                        SkillFinder
                    </p>
                    <p className="text-xs sm:text-sm text-charcoal/70 max-w-sm">
                        Connecting homeowners with trusted local artisans across
                        South Africa.
                    </p>
                    <div className="flex gap-4 pt-1 text-xs font-medium text-olive">
                        <Link href="/" className="hover:underline">
                            Browse Artisans
                        </Link>
                        <Link href="/post-job" className="hover:underline">
                            Post a Job
                        </Link>
                        <Link href="/dashboard" className="hover:underline">
                            Dashboard
                        </Link>
                    </div>
                </div>

                <div className="space-y-2.5 sm:text-right">
                    <h2 className="font-serif text-base font-bold text-charcoal">
                        Contact Us
                    </h2>
                    <div className="space-y-2">
                        {CONTACT_NUMBERS.map((item) => (
                            <div
                                key={item.raw}
                                className="flex flex-wrap sm:justify-end items-center gap-2 text-xs sm:text-sm"
                            >
                                <span className="text-charcoal/65">
                                    {item.label}:
                                </span>
                                <a
                                    href={`tel:${item.raw}`}
                                    className="font-semibold text-olive hover:underline"
                                >
                                    {item.display}
                                </a>
                                <a
                                    href={toWhatsAppLink(item.raw)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-white text-[11px] font-semibold transition"
                                >
                                    WhatsApp
                                </a>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="border-t border-olive/10 py-3 px-4 text-center text-[11px] text-charcoal/55 bg-linen/50">
                © {new Date().getFullYear()} SkillFinder. All rights reserved.
            </div>
        </footer>
    );
}
