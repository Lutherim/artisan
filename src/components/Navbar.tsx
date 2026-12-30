"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getUserRole } from "@/actions/offers";
import BrandLogo from "@/components/BrandLogo";

export default function Navbar() {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const [userName, setUserName] = useState<string | null>(null);
    const [isArtisan, setIsArtisan] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (currentUser) {
                setUserName(currentUser.displayName || null);
                try {
                    const token = await currentUser.getIdToken();
                    const role = await getUserRole(token);
                    setIsArtisan(role.isArtisan);
                    if (role.name) setUserName(role.name);
                } catch {
                    setIsArtisan(false);
                }
            } else {
                setUserName(null);
                setIsArtisan(false);
            }
        });
        return () => unsubscribe();
    }, []);

    async function handleSignOut() {
        await signOut(auth);
        setMenuOpen(false);
        router.refresh();
    }

    const dashboardLabel = isArtisan ? "My Jobs" : "My Requests";
    const firstName = userName ? userName.trim().split(" ")[0] : null;

    return (
        <header className="sticky top-0 z-50 bg-linen/95 backdrop-blur border-b border-olive/15">
            <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <BrandLogo />
                    {user && firstName && (
                        <Link
                            href="/profile"
                            className="hidden lg:inline-block text-xs font-medium text-olive bg-sage/80 hover:bg-sage px-3 py-1 rounded-full transition"
                        >
                            Welcome back, {firstName}
                        </Link>
                    )}
                </div>

                {/* Desktop Nav */}
                <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
                    <Link
                        href="/#artisans"
                        className="text-charcoal/80 hover:text-olive transition"
                    >
                        Artisans
                    </Link>
                    <Link
                        href="/#about"
                        className="text-charcoal/80 hover:text-olive transition"
                    >
                        About Us
                    </Link>
                    <Link
                        href="/#contact"
                        className="text-charcoal/80 hover:text-olive transition"
                    >
                        Contact Us
                    </Link>
                    {!isArtisan && (
                        <Link
                            href="/post-job"
                            className="text-charcoal/80 hover:text-olive transition"
                        >
                            Post a Job
                        </Link>
                    )}
                    {user && (
                        <>
                            <Link
                                href="/dashboard"
                                className="text-olive font-semibold hover:underline transition"
                            >
                                {dashboardLabel}
                            </Link>
                            <Link
                                href="/profile"
                                className="text-charcoal/80 hover:text-olive transition"
                            >
                                Profile
                            </Link>
                        </>
                    )}

                    {user ? (
                        <button
                            onClick={handleSignOut}
                            className="px-3.5 py-2 rounded-lg border border-olive/25 text-charcoal hover:bg-sage/50 transition text-xs font-semibold"
                        >
                            Sign Out
                        </button>
                    ) : (
                        <Link
                            href="/login"
                            className="px-4 py-2 rounded-lg bg-olive text-white hover:bg-olive-dark transition text-xs font-semibold"
                        >
                            Sign In
                        </Link>
                    )}
                </nav>

                {/* Mobile Right Side */}
                <div className="flex md:hidden items-center gap-2">
                    {user && firstName && (
                        <Link
                            href="/profile"
                            className="text-[11px] font-medium text-olive bg-sage/80 px-2.5 py-1 rounded-full max-w-[130px] truncate"
                        >
                            Hi, {firstName}
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={() => setMenuOpen(!menuOpen)}
                        className="p-2 rounded-lg border border-olive/20 text-charcoal"
                        aria-label="Toggle Menu"
                    >
                        {menuOpen ? "✕" : "☰"}
                    </button>
                </div>
            </div>

            {/* Mobile Dropdown */}
            {menuOpen && (
                <div className="md:hidden bg-white border-b border-olive/15 px-4 py-4 space-y-2.5 text-sm font-medium">
                    {user && userName && (
                        <p className="text-xs font-semibold text-olive pb-2 border-b border-olive/10">
                            Welcome back, {userName}
                        </p>
                    )}
                    <Link
                        href="/#artisans"
                        onClick={() => setMenuOpen(false)}
                        className="block py-1.5 text-charcoal/85"
                    >
                        Browse Artisans
                    </Link>
                    <Link
                        href="/#about"
                        onClick={() => setMenuOpen(false)}
                        className="block py-1.5 text-charcoal/85"
                    >
                        About Us
                    </Link>
                    <Link
                        href="/#contact"
                        onClick={() => setMenuOpen(false)}
                        className="block py-1.5 text-charcoal/85"
                    >
                        Contact Us
                    </Link>
                    {!isArtisan && (
                        <Link
                            href="/post-job"
                            onClick={() => setMenuOpen(false)}
                            className="block py-1.5 text-charcoal/85"
                        >
                            Post a Job
                        </Link>
                    )}
                    {user && (
                        <>
                            <Link
                                href="/dashboard"
                                onClick={() => setMenuOpen(false)}
                                className="block py-1.5 text-olive font-semibold"
                            >
                                {dashboardLabel}
                            </Link>
                            <Link
                                href="/profile"
                                onClick={() => setMenuOpen(false)}
                                className="block py-1.5 text-charcoal/85"
                            >
                                My Profile
                            </Link>
                        </>
                    )}
                    <div className="pt-2 border-t border-olive/10">
                        {user ? (
                            <button
                                onClick={handleSignOut}
                                className="w-full py-2.5 rounded-lg border border-olive/25 text-charcoal text-xs font-semibold"
                            >
                                Sign Out
                            </button>
                        ) : (
                            <Link
                                href="/login"
                                onClick={() => setMenuOpen(false)}
                                className="block text-center w-full py-2.5 rounded-lg bg-olive text-white text-xs font-semibold"
                            >
                                Sign In
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </header>
    );
}
