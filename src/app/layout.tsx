import type { Metadata } from "next";
import { Lora, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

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
    title: "SkillFinder | Trusted Local Artisans in South Africa",
    description:
        "Find top-rated local artisans in your area, post jobs with photos or videos, and connect directly on WhatsApp.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={`${lora.variable} ${plusJakarta.variable}`}>
            <body className="font-sans bg-linen text-charcoal antialiased">
                <Navbar />
                {children}
                <Footer />
            </body>
        </html>
    );
}
