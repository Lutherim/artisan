"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getUserRole } from "@/actions/offers";
import { updateUserPresence } from "@/actions/auth";
import BrandLogo from "@/components/BrandLogo";

export default function Navbar() {
    const router = useRouter();
    const pathname = usePathname();
    const [user, setUser] = useState<User | null>(null);
    const [userName, setUserName] = useState<string | null>(null);
    const [businessName, setBusinessName] = useState<string | null>(null);
    const [isArtisan, setIsArtisan] = useState(false);
    const [isBusiness, setIsBusiness] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (currentUser) {
                setUserName(currentUser.displayName || null);
                try {
                    const token = await currentUser.getIdToken();
                    const [role] = await Promise.all([
                        getUserRole(token),
                        updateUserPresence(token),
                    ]);

                    setIsArtisan(role.isArtisan);
                    setIsBusiness(Boolean(role.isBusiness));
                    setIsAdmin(Boolean(role.isAdmin));
                    setBusinessName(role.businessName || null);
                    if (role.name) setUserName(role.name);

                    try {
                        if (role.city) {
                            localStorage.setItem(
                                "skillfinder_user_city",
                                role.city,
                            );
                        }
                        localStorage.setItem(
                            "skillfinder_user_role",
                            role.isArtisan ? "artisan" : "customer",
                        );
                    } catch {
                        // Ignore storage restrictions
                    }
                } catch {
                    setIsArtisan(false);
                    setIsBusiness(false);
                    setIsAdmin(false);
                    setBusinessName(null);
                }
            } else {
                setUserName(null);
                setBusinessName(null);
                setIsArtisan(false);
                setIsBusiness(false);
                setIsAdmin(false);
            }
        });
        return () => unsubscribe();
    }, []);

    // Throttled 3-minute presence heartbeat while tab is visible
    useEffect(() => {
        if (!user) return;
        const beat = async () => {
            if (document.visibilityState !== "visible") return;
            try {
                const token = await user.getIdToken();
                await updateUserPresence(token);
            } catch {
                // Ignore transient errors
            }
        };
        const interval = setInterval(beat, 180_000);
        return () => clearInterval(interval);
    }, [user]);

    async function handleSignOut() {
        await signOut(auth);
        setMenuOpen(false);
        router.refresh();
    }

    const dashboardLabel = isArtisan ? "My Jobs" : "My Requests";
    const displayLabel =
        isBusiness && businessName
            ? businessName
            : userName
              ? userName.trim().split(" ")[0]
              : null;

    const navLinkCls = (active: boolean) =>
        `px-3 py-1.5 rounded-lg transition-colors duration-200 ${
            active
                ? "bg-sage text-olive font-semibold"
                : "text-charcoal/80 hover:bg-sage/75 hover:text-olive"
        }`;

    return (
        <header className="sticky top-0 z-50 bg-linen/95 backdrop-blur border-b border-olive/15">
            <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <BrandLogo />
                    {user && displayLabel && (
                        <Link
                            href="/profile"
                            className="hidden lg:inline-flex items-center gap-1.5 text-xs font-medium text-olive bg-sage/80 hover:bg-sage px-3 py-1 rounded-full transition max-w-[220px] truncate"
                        >
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span className="truncate">
                                Welcome back, {displayLabel}
                            </span>
                        </Link>
                    )}
                </div>

                {/* Desktop Nav */}
                <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
                    <Link
                        href="/?view=pros#feed"
                        className={navLinkCls(pathname === "/")}
                    >
                        Find a Pro
                    </Link>
                    <Link href="/?view=jobs#feed" className={navLinkCls(false)}>
                        Open Jobs
                    </Link>
                    <Link href="/#get-verified" className={navLinkCls(false)}>
                        Get Verified
                    </Link>
                    <Link
                        href="/#about"
                        className={navLinkCls(pathname === "/about")}
                    >
                        About Us
                    </Link>
                    {!isArtisan && (
                        <Link
                            href="/post-job"
                            className={navLinkCls(pathname === "/post-job")}
                        >
                            Post a Job
                        </Link>
                    )}
                    {user && (
                        <>
                            <Link
                                href="/dashboard"
                                className={navLinkCls(
                                    pathname === "/dashboard",
                                )}
                            >
                                {dashboardLabel}
                            </Link>
                            <Link
                                href="/profile"
                                className={navLinkCls(pathname === "/profile")}
                            >
                                Profile
                            </Link>
                            {isAdmin && (
                                <Link
                                    href="/admin"
                                    className={navLinkCls(
                                        pathname === "/admin",
                                    )}
                                >
                                    Admin
                                </Link>
                            )}
                        </>
                    )}

                    <div className="pl-1.5">
                        {user ? (
                            <button
                                type="button"
                                onClick={handleSignOut}
                                className="px-3.5 py-2 rounded-lg border border-olive/25 text-charcoal hover:bg-olive hover:text-white hover:border-olive transition text-xs font-semibold"
                            >
                                Sign Out
                            </button>
                        ) : (
                            <Link
                                href="/login"
                                className="px-4 py-2 rounded-lg bg-olive text-white hover:bg-olive-dark transition text-xs font-semibold shadow-xs"
                            >
                                Sign In
                            </Link>
                        )}
                    </div>
                </nav>

                {/* Mobile Right Side */}
                <div className="flex md:hidden items-center gap-2">
                    {user && displayLabel && (
                        <Link
                            href="/profile"
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-olive bg-sage/80 px-2.5 py-1 rounded-full max-w-[140px]"
                        >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                            <span className="truncate">Hi, {displayLabel}</span>
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={() => setMenuOpen(!menuOpen)}
                        className="p-2 rounded-lg border border-olive/20 text-charcoal hover:bg-sage/60 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
                        aria-label="Toggle Menu"
                    >
                        {menuOpen ? "✕" : "☰"}
                    </button>
                </div>
            </div>

            {/* Mobile Dropdown */}
            {menuOpen && (
                <div className="md:hidden bg-white border-b border-olive/15 px-4 py-4 space-y-1.5 text-sm font-medium shadow-md">
                    {user && displayLabel && (
                        <p className="text-xs font-semibold text-olive pb-2 mb-1 border-b border-olive/10 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span>
                                Welcome back, {displayLabel}
                                {isBusiness
                                    ? " (Business)"
                                    : isArtisan
                                      ? " (Artisan)"
                                      : ""}
                            </span>
                        </p>
                    )}
                    <Link
                        href="/?view=pros#feed"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3 py-2.5 rounded-lg text-charcoal/85 hover:bg-sage/60 hover:text-olive transition"
                    >
                        Find a Verified Pro
                    </Link>
                    <Link
                        href="/?view=jobs#feed"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3 py-2.5 rounded-lg text-charcoal/85 hover:bg-sage/60 hover:text-olive transition"
                    >
                        Open Customer Jobs
                    </Link>
                    <Link
                        href="/#get-verified"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3 py-2.5 rounded-lg text-charcoal/85 hover:bg-sage/60 hover:text-olive transition"
                    >
                        How to Get Verified
                    </Link>
                    <Link
                        href="/#about"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3 py-2.5 rounded-lg text-charcoal/85 hover:bg-sage/60 hover:text-olive transition"
                    >
                        About Us
                    </Link>
                    {!isArtisan && (
                        <Link
                            href="/post-job"
                            onClick={() => setMenuOpen(false)}
                            className="block px-3 py-2.5 rounded-lg text-charcoal/85 hover:bg-sage/60 hover:text-olive transition"
                        >
                            Post a Job
                        </Link>
                    )}
                    {user && (
                        <>
                            <Link
                                href="/dashboard"
                                onClick={() => setMenuOpen(false)}
                                className="block px-3 py-2.5 rounded-lg text-olive font-semibold hover:bg-sage/60 transition"
                            >
                                {dashboardLabel}
                            </Link>
                            <Link
                                href="/profile"
                                onClick={() => setMenuOpen(false)}
                                className="block px-3 py-2.5 rounded-lg text-charcoal/85 hover:bg-sage/60 hover:text-olive transition"
                            >
                                My Profile
                            </Link>
                            {isAdmin && (
                                <Link
                                    href="/admin"
                                    onClick={() => setMenuOpen(false)}
                                    className="block px-3 py-2.5 rounded-lg text-[#9A631E] font-semibold hover:bg-sage/60 transition"
                                >
                                    Admin Dashboard
                                </Link>
                            )}
                        </>
                    )}
                    <div className="pt-2 border-t border-olive/10">
                        {user ? (
                            <button
                                type="button"
                                onClick={handleSignOut}
                                className="w-full min-h-[44px] py-2.5 rounded-xl border border-olive/25 text-charcoal hover:bg-sage/50 transition text-xs font-semibold"
                            >
                                Sign Out
                            </button>
                        ) : (
                            <Link
                                href="/login"
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center justify-center min-h-[44px] w-full py-2.5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                            >
                                Sign In / Create Account
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </header>
    );
}
