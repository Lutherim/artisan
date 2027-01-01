"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, updateProfile, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
    getMyProfile,
    updateMyProfile,
    addPortfolioItem,
    deletePortfolioItem,
} from "@/actions/profile";
import { uploadJobMedia } from "@/lib/upload";
import {
    cleanPhone,
    REGEX,
    validateMediaFile,
    validateSALocation,
} from "@/lib/validation";
import { STANDARD_TRADES, SMALL_JOB_CATEGORIES } from "@/lib/trades";
import ImageWithFallback from "@/components/ImageWithFallback";
import LoadingButton from "@/components/LoadingButton";
import LightLoader, { JobCardSkeletonList } from "@/components/LightLoader";
import RevealOnScroll from "@/components/RevealOnScroll";
import VerifiedBadge from "@/components/VerifiedBadge";
import SALocationFields from "@/components/SALocationFields";
import { getTradeCoverPlaceholder } from "@/lib/placeholders";

interface PortfolioItem {
    id: string | number;
    title: string;
    description: string | null;
    beforeImageUrl: string | null;
    afterImageUrl: string | null;
    videoUrl: string | null;
}

export default function ProfilePage() {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const [ready, setReady] = useState(false);
    const [isArtisan, setIsArtisan] = useState(false);
    const [isVerified, setIsVerified] = useState(false);

    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [city, setCity] = useState("");
    const [suburb, setSuburb] = useState("");
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

    const [isBusiness, setIsBusiness] = useState(false);
    const [businessName, setBusinessName] = useState("");
    const [registrationNumber, setRegistrationNumber] = useState("");
    const [defaultTeamSize, setDefaultTeamSize] = useState(1);

    const [trade, setTrade] = useState<string>(STANDARD_TRADES[0]);
    const [additionalTrades, setAdditionalTrades] = useState<string[]>([]);
    const [bio, setBio] = useState("");
    const [qualifications, setQualifications] = useState("");
    const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [coverPreview, setCoverPreview] = useState<string | null>(null);
    const [stats, setStats] = useState({ avgRating: 0, completedJobs: 0 });

    const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
    const [workTitle, setWorkTitle] = useState("");
    const [workDesc, setWorkDesc] = useState("");
    const [beforeFile, setBeforeFile] = useState<File | null>(null);
    const [afterFile, setAfterFile] = useState<File | null>(null);
    const [videoFile, setVideoFile] = useState<File | null>(null);

    const [savingProfile, setSavingProfile] = useState(false);
    const [savingWork, setSavingWork] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadProfile = useCallback(async (currentUser: User) => {
        const token = await currentUser.getIdToken();
        const data = await getMyProfile(token);
        setName(data.user.name);
        setPhone(data.user.phone || "");
        setCity(data.user.city);
        setSuburb(data.user.suburb);
        setAvatarUrl(data.user.avatarUrl);

        if (data.artisan) {
            setIsArtisan(true);
            setIsVerified(Boolean(data.artisan.isVerified));
            setTrade(data.artisan.trade);
            setAdditionalTrades(data.artisan.additionalTradesList || []);
            setBio(data.artisan.bio || "");
            setQualifications(data.artisan.qualifications || "");
            setCoverImageUrl(data.artisan.coverImageUrl);
            setIsBusiness(Boolean(data.artisan.isBusiness));
            setBusinessName(data.artisan.businessName || "");
            setRegistrationNumber(data.artisan.registrationNumber || "");
            setDefaultTeamSize(data.artisan.defaultTeamSize ?? 1);
            setStats({
                avgRating: data.artisan.avgRating,
                completedJobs: data.artisan.completedJobs,
            });
            setPortfolio(data.portfolio);
        }
    }, []);

    useEffect(() => {
        if (!avatarFile) {
            setAvatarPreview(null);
            return;
        }
        const objectUrl = URL.createObjectURL(avatarFile);
        setAvatarPreview(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [avatarFile]);

    useEffect(() => {
        if (!coverFile) {
            setCoverPreview(null);
            return;
        }
        const objectUrl = URL.createObjectURL(coverFile);
        setCoverPreview(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [coverFile]);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (!currentUser) {
                setReady(true);
                return;
            }
            try {
                await loadProfile(currentUser);
            } catch (err: unknown) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Could not load profile.",
                );
            } finally {
                setReady(true);
            }
        });
        return () => unsubscribe();
    }, [loadProfile]);

    function toggleExtraTrade(skill: string) {
        if (skill === trade) return;
        setAdditionalTrades((prev) =>
            prev.includes(skill)
                ? prev.filter((item) => item !== skill)
                : prev.length < 8
                  ? [...prev, skill]
                  : prev,
        );
    }

    function handleValidatedImage(
        file: File | null,
        setter: (f: File | null) => void,
    ) {
        setError(null);
        if (!file) {
            setter(null);
            return;
        }
        const errMsg = validateMediaFile(file, "imageOnly", 20);
        if (errMsg) {
            setError(errMsg);
            setter(null);
            return;
        }
        setter(file);
    }

    async function handleSaveProfile(e: React.FormEvent) {
        e.preventDefault();
        if (!user) return;
        setError(null);
        setMessage(null);

        if (!REGEX.name.test(name.trim())) {
            setError("Please enter a valid full name.");
            return;
        }
        if (isArtisan && isBusiness && businessName.trim().length < 2) {
            setError("Please enter your business name.");
            return;
        }
        if (phone && !REGEX.saPhone.test(cleanPhone(phone))) {
            setError(
                "Enter a valid South African phone number (e.g. 072 123 4567).",
            );
            return;
        }
        const locErr = validateSALocation(city, suburb);
        if (locErr) {
            setError(locErr);
            return;
        }

        setSavingProfile(true);
        try {
            let nextAvatar = avatarUrl;
            let nextCover = coverImageUrl;

            if (avatarFile) {
                const uploaded = await uploadJobMedia(avatarFile);
                nextAvatar = uploaded.url;
                setAvatarFile(null);
            }

            if (isArtisan && coverFile) {
                const uploaded = await uploadJobMedia(coverFile);
                nextCover = uploaded.url;
                setCoverFile(null);
            }

            const token = await user.getIdToken();
            await updateMyProfile({
                idToken: token,
                name,
                phone: cleanPhone(phone),
                city,
                suburb,
                avatarUrl: nextAvatar,
                trade: isArtisan ? trade : undefined,
                additionalTrades: isArtisan ? additionalTrades : undefined,
                bio: isArtisan ? bio : undefined,
                qualifications: isArtisan ? qualifications : undefined,
                coverImageUrl: isArtisan ? nextCover : undefined,
                isBusiness: isArtisan ? isBusiness : undefined,
                businessName: isArtisan
                    ? isBusiness
                        ? businessName.trim()
                        : null
                    : undefined,
                registrationNumber: isArtisan
                    ? isBusiness
                        ? registrationNumber.trim() || null
                        : null
                    : undefined,
                defaultTeamSize: isArtisan ? defaultTeamSize : undefined,
            });

            await updateProfile(user, {
                displayName:
                    isArtisan && isBusiness && businessName.trim()
                        ? businessName.trim()
                        : name.trim(),
            });
            localStorage.setItem("skillfinder_user_city", city.trim());

            // Targeted refresh without reloading the whole browser page
            await loadProfile(user);
            router.refresh();
            setMessage("Profile saved and updated!");
        } catch (err: unknown) {
            setError(
                err instanceof Error ? err.message : "Failed to save profile.",
            );
            await loadProfile(user).catch(() => {});
        } finally {
            setSavingProfile(false);
        }
    }

    async function handleAddWork(e: React.FormEvent) {
        e.preventDefault();
        if (!user) return;
        setError(null);
        setMessage(null);

        if (!workTitle.trim()) {
            setError("Please enter a title for your project.");
            return;
        }
        if (!beforeFile && !afterFile && !videoFile) {
            setError("Upload a Before photo, After photo, or short video.");
            return;
        }
        const vidErr = validateMediaFile(videoFile, "imageOrVideo", 20);
        if (vidErr) {
            setError(vidErr);
            return;
        }

        setSavingWork(true);
        try {
            const [beforeRes, afterRes, videoRes] = await Promise.all([
                beforeFile ? uploadJobMedia(beforeFile) : Promise.resolve(null),
                afterFile ? uploadJobMedia(afterFile) : Promise.resolve(null),
                videoFile ? uploadJobMedia(videoFile) : Promise.resolve(null),
            ]);

            const token = await user.getIdToken();
            await addPortfolioItem({
                idToken: token,
                title: workTitle,
                description: workDesc,
                beforeImageUrl: beforeRes?.url || null,
                afterImageUrl: afterRes?.url || null,
                videoUrl: videoRes?.url || null,
            });

            setWorkTitle("");
            setWorkDesc("");
            setBeforeFile(null);
            setAfterFile(null);
            setVideoFile(null);
            await loadProfile(user);
            router.refresh();
            setMessage("Before & After project added to your showcase!");
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not upload project.",
            );
            await loadProfile(user).catch(() => {});
        } finally {
            setSavingWork(false);
        }
    }

    async function handleDeleteWork(itemId: string | number) {
        if (!user) return;
        setError(null);
        try {
            const token = await user.getIdToken();
            await deletePortfolioItem(token, itemId as never);
            await loadProfile(user);
            router.refresh();
        } catch (err: unknown) {
            setError(
                err instanceof Error ? err.message : "Could not delete item.",
            );
            await loadProfile(user).catch(() => {});
        }
    }

    if (!ready) {
        return (
            <main className="min-h-screen bg-linen px-4 py-10">
                <div className="max-w-3xl mx-auto space-y-6">
                    <LightLoader label="Loading your profile & showcase..." />
                    <JobCardSkeletonList count={2} />
                </div>
            </main>
        );
    }

    if (!user) {
        return (
            <main className="min-h-screen bg-linen text-charcoal flex items-center justify-center px-4">
                <div className="bg-white border border-olive/15 rounded-2xl p-8 text-center space-y-4 max-w-md w-full">
                    <h1 className="font-serif text-xl font-bold">
                        Sign in to view your profile
                    </h1>
                    <Link
                        href="/login"
                        className="inline-flex items-center justify-center min-h-[44px] bg-olive hover:bg-olive-dark text-white text-sm font-semibold px-6 rounded-xl"
                    >
                        Go to Sign In
                    </Link>
                </div>
            </main>
        );
    }

    const displayHeaderName =
        isArtisan && isBusiness && businessName.trim()
            ? businessName.trim()
            : name || "Your Name";

    return (
        <main className="min-h-screen bg-linen text-charcoal py-8 px-4">
            <div className="max-w-3xl mx-auto space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="font-serif text-2xl sm:text-3xl font-bold">
                                {isArtisan
                                    ? isBusiness
                                        ? "Business Profile & Showcase"
                                        : "Artisan Profile & Showcase"
                                    : "My Profile"}
                            </h1>
                            {isArtisan && isVerified && (
                                <VerifiedBadge size="md" />
                            )}
                        </div>
                        <p className="text-sm text-charcoal/70 mt-1">
                            {isArtisan
                                ? "List all your trades, manage business details, and showcase before & after work."
                                : "Manage your profile photo and South African location."}
                        </p>
                    </div>

                    {isArtisan && (
                        <Link
                            href={`/artisans/${user.uid}`}
                            className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border border-olive/25 bg-white hover:bg-sage/40 text-olive text-xs font-semibold transition"
                        >
                            View Public Page →
                        </Link>
                    )}
                </div>

                {/* Verification Status Banner for Artisans & Businesses */}
                {isArtisan && !isVerified && (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-1.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                            Account Pending Verification
                        </p>
                        <p className="text-xs text-amber-900/85 leading-relaxed">
                            Complete your profile, select all trades you offer,
                            and upload at least 2 real before-and-after project
                            photos below. Once SkillFinder verifies your ID
                            {isBusiness ? " & CIPC registration" : ""}, your{" "}
                            <strong>Verified Badge</strong> will go live and
                            customers will see your profile on the public feed.
                        </p>
                    </div>
                )}

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="bg-sage/70 border border-olive/25 text-olive text-sm rounded-xl px-4 py-3">
                        {message}
                    </div>
                )}

                <form
                    onSubmit={handleSaveProfile}
                    className="form-enter bg-white border border-olive/15 rounded-2xl shadow-sm overflow-hidden"
                >
                    {isArtisan && (
                        <div className="relative h-44 sm:h-52 w-full bg-olive/80 overflow-hidden">
                            <div className="absolute inset-0">
                                <ImageWithFallback
                                    src={coverPreview || coverImageUrl}
                                    fallbackSrc={getTradeCoverPlaceholder(
                                        trade,
                                    )}
                                    alt={`${trade} cover`}
                                    className="h-full w-full"
                                    priority
                                />
                            </div>
                            <div className="absolute inset-0 bg-gradient-to-t from-charcoal/65 via-charcoal/15 to-transparent" />
                            <div className="relative z-10 h-full flex items-end justify-end p-4">
                                <label className="cursor-pointer bg-white/95 hover:bg-white text-charcoal text-xs font-semibold px-3.5 py-2 rounded-xl shadow-sm backdrop-blur transition">
                                    {coverFile
                                        ? "Cover selected ✓"
                                        : "Change Background Image"}
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/avif"
                                        className="hidden"
                                        onChange={(e) =>
                                            handleValidatedImage(
                                                e.target.files?.[0] || null,
                                                setCoverFile,
                                            )
                                        }
                                    />
                                </label>
                            </div>
                        </div>
                    )}

                    <div className="p-5 sm:p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <ImageWithFallback
                                src={avatarPreview || avatarUrl}
                                fallbackSrc="/images/hero_sa_craftsman.jpg"
                                alt={`${displayHeaderName} profile photo`}
                                className="h-16 w-16 shrink-0 rounded-2xl border border-olive/20"
                            />
                            <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-semibold text-sm truncate">
                                        {displayHeaderName}
                                    </p>
                                    {isArtisan && isBusiness && (
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#C88A3B]/15 text-[#9A631E]">
                                            Business Profile
                                        </span>
                                    )}
                                </div>
                                {isArtisan && (
                                    <p className="text-xs text-charcoal/65">
                                        ★{" "}
                                        {stats.avgRating > 0
                                            ? stats.avgRating.toFixed(1)
                                            : "New"}{" "}
                                        • {stats.completedJobs} completed{" "}
                                        {stats.completedJobs === 1
                                            ? "job"
                                            : "jobs"}
                                    </p>
                                )}
                                <label className="inline-block cursor-pointer text-xs font-semibold text-olive hover:underline">
                                    {avatarFile
                                        ? "New photo ready ✓"
                                        : isBusiness
                                          ? "Upload business logo / photo"
                                          : "Upload profile photo"}
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/avif"
                                        className="hidden"
                                        onChange={(e) =>
                                            handleValidatedImage(
                                                e.target.files?.[0] || null,
                                                setAvatarFile,
                                            )
                                        }
                                    />
                                </label>
                            </div>
                        </div>

                        {isArtisan && (
                            <div className="rounded-xl border border-olive/15 bg-linen/50 p-4 space-y-3">
                                <p className="text-xs font-semibold text-charcoal">
                                    Profile Type
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <label
                                        className={`cursor-pointer rounded-xl border p-3 flex items-center justify-between transition ${
                                            !isBusiness
                                                ? "border-olive bg-sage/60 text-olive"
                                                : "border-olive/20 bg-white text-charcoal"
                                        }`}
                                    >
                                        <div>
                                            <span className="block text-xs font-semibold">
                                                Solo Artisan
                                            </span>
                                            <span className="block text-[11px] text-charcoal/65">
                                                Independent tradesperson
                                            </span>
                                        </div>
                                        <input
                                            type="radio"
                                            name="profileType"
                                            checked={!isBusiness}
                                            onChange={() => {
                                                setIsBusiness(false);
                                                setDefaultTeamSize(1);
                                            }}
                                            className="accent-olive"
                                        />
                                    </label>

                                    <label
                                        className={`cursor-pointer rounded-xl border p-3 flex items-center justify-between transition ${
                                            isBusiness
                                                ? "border-olive bg-sage/60 text-olive"
                                                : "border-olive/20 bg-white text-charcoal"
                                        }`}
                                    >
                                        <div>
                                            <span className="block text-xs font-semibold">
                                                Business Profile
                                            </span>
                                            <span className="block text-[11px] text-charcoal/65">
                                                Company or crew
                                            </span>
                                        </div>
                                        <input
                                            type="radio"
                                            name="profileType"
                                            checked={isBusiness}
                                            onChange={() => {
                                                setIsBusiness(true);
                                                if (defaultTeamSize < 2) {
                                                    setDefaultTeamSize(2);
                                                }
                                            }}
                                            className="accent-olive"
                                        />
                                    </label>
                                </div>

                                {isBusiness && (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                                        <div className="sm:col-span-3">
                                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                                Business / Company Name *
                                            </label>
                                            <input
                                                type="text"
                                                required={isBusiness}
                                                value={businessName}
                                                onChange={(e) =>
                                                    setBusinessName(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="e.g. Plumbing Pros Polokwane"
                                                className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                                CIPC / Registration Number
                                                (Optional)
                                            </label>
                                            <input
                                                type="text"
                                                value={registrationNumber}
                                                onChange={(e) =>
                                                    setRegistrationNumber(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="e.g. 2024/123456/07"
                                                className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                                Usual Team Size
                                            </label>
                                            <input
                                                type="number"
                                                min={1}
                                                max={50}
                                                value={defaultTeamSize}
                                                onChange={(e) =>
                                                    setDefaultTeamSize(
                                                        Math.min(
                                                            Math.max(
                                                                Number(
                                                                    e.target
                                                                        .value,
                                                                ) || 1,
                                                                1,
                                                            ),
                                                            50,
                                                        ),
                                                    )
                                                }
                                                className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    {isArtisan && isBusiness
                                        ? "Contact Person Full Name"
                                        : "Full Name"}
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    WhatsApp / Phone Number
                                </label>
                                <input
                                    type="tel"
                                    required
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                />
                            </div>
                        </div>

                        <SALocationFields
                            city={city}
                            suburb={suburb}
                            onCityChange={setCity}
                            onSuburbChange={setSuburb}
                            disabled={savingProfile}
                        />

                        {isArtisan && (
                            <>
                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Primary Trade / Category
                                    </label>
                                    <select
                                        value={trade}
                                        onChange={(e) => {
                                            const next = e.target.value;
                                            setTrade(next);
                                            setAdditionalTrades((prev) =>
                                                prev.filter((t) => t !== next),
                                            );
                                        }}
                                        className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    >
                                        <optgroup label="Standard Trades">
                                            {STANDARD_TRADES.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </optgroup>
                                        <optgroup label="Small & Quick Fixes">
                                            {SMALL_JOB_CATEGORIES.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </optgroup>
                                    </select>
                                </div>

                                {/* Additional Trades / Multi-Skill Selector */}
                                <div className="rounded-xl border border-olive/15 bg-linen/50 p-4 space-y-2.5">
                                    <div>
                                        <p className="text-xs font-semibold text-charcoal">
                                            Additional Skills &amp; Services You
                                            Also Offer
                                        </p>
                                        <p className="text-[11px] text-charcoal/65">
                                            Select up to 8 extra skills (e.g.
                                            Carpentry + Painting + Small Fixes)
                                            so customers find you for every job
                                            you can handle.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-olive">
                                            Standard Trades
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {STANDARD_TRADES.filter(
                                                (t) => t !== trade,
                                            ).map((skill) => {
                                                const active =
                                                    additionalTrades.includes(
                                                        skill,
                                                    );
                                                return (
                                                    <button
                                                        key={skill}
                                                        type="button"
                                                        onClick={() =>
                                                            toggleExtraTrade(
                                                                skill,
                                                            )
                                                        }
                                                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                                                            active
                                                                ? "bg-olive text-white border-olive"
                                                                : "bg-white text-charcoal/80 border-olive/20 hover:bg-sage/60"
                                                        }`}
                                                    >
                                                        {active
                                                            ? `✓ ${skill}`
                                                            : `+ ${skill}`}
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A631E] pt-1">
                                            Small &amp; Quick Fixes
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {SMALL_JOB_CATEGORIES.filter(
                                                (t) => t !== trade,
                                            ).map((skill) => {
                                                const active =
                                                    additionalTrades.includes(
                                                        skill,
                                                    );
                                                return (
                                                    <button
                                                        key={skill}
                                                        type="button"
                                                        onClick={() =>
                                                            toggleExtraTrade(
                                                                skill,
                                                            )
                                                        }
                                                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                                                            active
                                                                ? "bg-olive text-white border-olive"
                                                                : "bg-white text-charcoal/80 border-olive/20 hover:bg-sage/60"
                                                        }`}
                                                    >
                                                        {active
                                                            ? `✓ ${skill}`
                                                            : `+ ${skill}`}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        {isBusiness
                                            ? "About Your Business, Services & Hours"
                                            : "Bio / About Your Work"}
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={bio}
                                        onChange={(e) => setBio(e.target.value)}
                                        placeholder="Tell customers about your services, years of experience, and whether you handle small quick repairs..."
                                        className="w-full rounded-xl border border-olive/20 bg-linen/40 p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Qualifications, Trade Certificates &amp;
                                        Guarantees (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={qualifications}
                                        onChange={(e) =>
                                            setQualifications(e.target.value)
                                        }
                                        placeholder="e.g. Red Seal Plumber, PIRB Registered, 6-Month Workmanship Warranty"
                                        className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>
                            </>
                        )}

                        <LoadingButton
                            loading={savingProfile}
                            loadingText="Saving profile..."
                            className="w-full sm:w-auto min-h-[44px] px-6 rounded-xl bg-olive hover:bg-olive-dark text-white text-sm font-semibold transition"
                        >
                            Save Changes
                        </LoadingButton>
                    </div>
                </form>

                {isArtisan && (
                    <section className="space-y-5 pt-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="font-serif text-xl font-bold">
                                    Before &amp; After Work Showcase
                                </h2>
                                <p className="text-xs text-charcoal/70 mt-0.5">
                                    Upload real before/after photos or a short
                                    video (max 20MB).
                                </p>
                            </div>
                            <span className="text-xs font-semibold text-olive bg-sage px-2.5 py-1 rounded-full shrink-0">
                                {portfolio.length}{" "}
                                {portfolio.length === 1
                                    ? "project"
                                    : "projects"}
                            </span>
                        </div>

                        <form
                            onSubmit={handleAddWork}
                            className="form-enter bg-white border border-olive/15 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
                            aria-busy={savingWork}
                        >
                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    Project Title *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={workTitle}
                                    onChange={(e) =>
                                        setWorkTitle(e.target.value)
                                    }
                                    placeholder="e.g. Bathroom Re-tiling in Flora Park"
                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    Short Note (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={workDesc}
                                    onChange={(e) =>
                                        setWorkDesc(e.target.value)
                                    }
                                    placeholder="e.g. Completed in 2 days with waterproof grouting"
                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Before Photo
                                    </label>
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/avif"
                                        onChange={(e) =>
                                            handleValidatedImage(
                                                e.target.files?.[0] || null,
                                                setBeforeFile,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold file:cursor-pointer"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        After Photo
                                    </label>
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/avif"
                                        onChange={(e) =>
                                            handleValidatedImage(
                                                e.target.files?.[0] || null,
                                                setAfterFile,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold file:cursor-pointer"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Before &amp; After Video
                                    </label>
                                    <input
                                        type="file"
                                        accept="video/mp4,video/webm,video/quicktime"
                                        onChange={(e) =>
                                            setVideoFile(
                                                e.target.files?.[0] || null,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold file:cursor-pointer"
                                    />
                                </div>
                            </div>

                            <LoadingButton
                                loading={savingWork}
                                loadingText="Uploading media..."
                                className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                            >
                                + Add to Showcase
                            </LoadingButton>
                        </form>

                        {portfolio.length > 0 && (
                            <div className="space-y-4">
                                {portfolio.map((item) => (
                                    <RevealOnScroll key={item.id}>
                                        <div className="bg-white border border-olive/15 rounded-2xl p-5 shadow-sm space-y-3">
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <h3 className="font-serif font-semibold text-base">
                                                        {item.title}
                                                    </h3>
                                                    {item.description && (
                                                        <p className="text-xs text-charcoal/70 mt-0.5">
                                                            {item.description}
                                                        </p>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleDeleteWork(
                                                            item.id,
                                                        )
                                                    }
                                                    className="text-xs text-red-600 hover:underline font-medium shrink-0"
                                                >
                                                    Remove
                                                </button>
                                            </div>

                                            {(item.beforeImageUrl ||
                                                item.afterImageUrl) && (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {item.beforeImageUrl && (
                                                        <div className="space-y-1">
                                                            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-linen text-charcoal/75 px-2.5 py-0.5 rounded-full">
                                                                Before
                                                            </span>
                                                            <img
                                                                src={
                                                                    item.beforeImageUrl
                                                                }
                                                                alt={`${item.title} before`}
                                                                className="w-full h-52 object-cover rounded-xl border border-olive/15"
                                                            />
                                                        </div>
                                                    )}
                                                    {item.afterImageUrl && (
                                                        <div className="space-y-1">
                                                            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider bg-sage text-olive px-2.5 py-0.5 rounded-full">
                                                                After
                                                            </span>
                                                            <img
                                                                src={
                                                                    item.afterImageUrl
                                                                }
                                                                alt={`${item.title} after`}
                                                                className="w-full h-52 object-cover rounded-xl border border-olive/15"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {item.videoUrl && (
                                                <video
                                                    src={item.videoUrl}
                                                    controls
                                                    className="w-full max-h-72 rounded-xl border border-olive/15 bg-charcoal/5"
                                                />
                                            )}
                                        </div>
                                    </RevealOnScroll>
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </div>
        </main>
    );
}
