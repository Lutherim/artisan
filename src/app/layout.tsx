import type { Metadata } from "next";
import { Lora, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const FALLBACK_SITE_URL = "https://artisansreal.vercel.app";

function getSafeSiteUrl(): string {
    const raw = (
        process.env.NEXT_PUBLIC_SITE_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        FALLBACK_SITE_URL
    )
        .trim()
        .replace(/^["']|["']$/g, "");

    if (!raw) return FALLBACK_SITE_URL;

    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

    try {
        return new URL(withProtocol).origin;
    } catch {
        return FALLBACK_SITE_URL;
    }
}

const SITE_URL = getSafeSiteUrl();

const lora = Lora({
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    variable: "--font-serif",
    display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    variable: "--font-sans",
    display: "swap",
});

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: {
        default:
            "SkillFinder | Trusted Local Artisans, Trade Businesses & Small Jobs",
        template: "%s | SkillFinder",
    },
    description:
        "Find top-rated local artisans and trade businesses in South Africa for big projects or small home fixes, view before-and-after proof, and connect directly on WhatsApp.",
    alternates: {
        canonical: "/",
    },
    openGraph: {
        type: "website",
        locale: "en_ZA",
        url: SITE_URL,
        siteName: "SkillFinder",
        title: "SkillFinder | Trusted Local Artisans & Trade Businesses",
        description:
            "Find top-rated local artisans in your area, post big or small jobs with photos or videos, and connect directly on WhatsApp.",
    },
    robots: {
        index: true,
        follow: true,
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={`${lora.variable} ${plusJakarta.variable}`}>
            <body className="font-sans text-charcoal antialiased min-h-screen flex flex-col">
                <Navbar />
                <div className="flex-1">{children}</div>
                <Footer />
            </body>
        </html>
    );
}
