"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, updateProfile, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
    getMyProfile,
    updateMyProfile,
    addPortfolioItem,
    deletePortfolioItem,
} from "@/actions/profile";
import { uploadJobMedia } from "@/lib/upload";
import { cleanPhone, REGEX } from "@/lib/validation";
import ImageWithFallback from "@/components/ImageWithFallback";
import LoadingButton from "@/components/LoadingButton";
import { getTradeCoverPlaceholder } from "@/lib/placeholders";

const TRADES = [
    "Plumber",
    "Electrician",
    "Builder",
    "Carpenter",
    "Roofer",
    "Tiler",
    "Painter",
    "Cabinet Installer",
    "Paver",
    "General Handyman",
];

interface PortfolioItem {
    id: string | number;
    title: string;
    description: string | null;
    beforeImageUrl: string | null;
    afterImageUrl: string | null;
    videoUrl: string | null;
}

export default function ProfilePage() {
    const [user, setUser] = useState<User | null>(null);
    const [ready, setReady] = useState(false);
    const [isArtisan, setIsArtisan] = useState(false);

    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [city, setCity] = useState("");
    const [suburb, setSuburb] = useState("");
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

    const [trade, setTrade] = useState(TRADES[0]);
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
                const token = await currentUser.getIdToken();
                const data = await getMyProfile(token);
                setName(data.user.name);
                setPhone(data.user.phone || "");
                setCity(data.user.city);
                setSuburb(data.user.suburb);
                setAvatarUrl(data.user.avatarUrl);

                if (data.artisan) {
                    setIsArtisan(true);
                    setTrade(data.artisan.trade);
                    setBio(data.artisan.bio || "");
                    setQualifications(data.artisan.qualifications || "");
                    setCoverImageUrl(data.artisan.coverImageUrl);
                    setStats({
                        avgRating: data.artisan.avgRating,
                        completedJobs: data.artisan.completedJobs,
                    });
                    setPortfolio(data.portfolio);
                }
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
    }, []);

    async function handleSaveProfile(e: React.FormEvent) {
        e.preventDefault();
        if (!user) return;
        setError(null);
        setMessage(null);

        if (!REGEX.name.test(name.trim())) {
            setError("Please enter a valid full name.");
            return;
        }
        if (phone && !REGEX.saPhone.test(cleanPhone(phone))) {
            setError(
                "Enter a valid South African phone number (e.g. 072 123 4567).",
            );
            return;
        }

        setSavingProfile(true);
        try {
            let nextAvatar = avatarUrl;
            let nextCover = coverImageUrl;

            if (avatarFile) {
                const uploaded = await uploadJobMedia(avatarFile);
                nextAvatar = uploaded.url;
                setAvatarUrl(uploaded.url);
                setAvatarFile(null);
            }

            if (isArtisan && coverFile) {
                const uploaded = await uploadJobMedia(coverFile);
                nextCover = uploaded.url;
                setCoverImageUrl(uploaded.url);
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
                bio: isArtisan ? bio : undefined,
                qualifications: isArtisan ? qualifications : undefined,
                coverImageUrl: isArtisan ? nextCover : undefined,
            });

            await updateProfile(user, { displayName: name.trim() });
            localStorage.setItem("skillfinder_user_city", city.trim());
            setMessage("Profile saved successfully!");
        } catch (err: unknown) {
            setError(
                err instanceof Error ? err.message : "Failed to save profile.",
            );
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

        setSavingWork(true);
        try {
            const [beforeRes, afterRes, videoRes] = await Promise.all([
                beforeFile ? uploadJobMedia(beforeFile) : Promise.resolve(null),
                afterFile ? uploadJobMedia(afterFile) : Promise.resolve(null),
                videoFile ? uploadJobMedia(videoFile) : Promise.resolve(null),
            ]);

            const token = await user.getIdToken();
            const res = await addPortfolioItem({
                idToken: token,
                title: workTitle,
                description: workDesc,
                beforeImageUrl: beforeRes?.url || null,
                afterImageUrl: afterRes?.url || null,
                videoUrl: videoRes?.url || null,
            });

            setPortfolio((prev) => [res.item, ...prev]);
            setWorkTitle("");
            setWorkDesc("");
            setBeforeFile(null);
            setAfterFile(null);
            setVideoFile(null);
            setMessage("Before & After project added to your public page!");
        } catch (err: unknown) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not upload project.",
            );
        } finally {
            setSavingWork(false);
        }
    }

    async function handleDeleteWork(itemId: string | number) {
        if (!user) return;
        const previous = portfolio;
        setPortfolio((prev) => prev.filter((item) => item.id !== itemId));

        try {
            const token = await user.getIdToken();
            await deletePortfolioItem(token, itemId as never);
        } catch {
            setPortfolio(previous);
        }
    }

    if (!ready) {
        return (
            <main className="min-h-screen bg-linen px-4 py-10">
                <div className="max-w-3xl mx-auto space-y-6">
                    <div className="flex items-center gap-3 text-sm font-medium text-olive">
                        <span className="w-5 h-5 rounded-full border-2 border-olive/25 border-t-olive animate-spin" />
                        <span>Loading...</span>
                    </div>
                    <div className="space-y-4 animate-pulse">
                        <div className="h-40 bg-white border border-olive/10 rounded-2xl" />
                        <div className="h-48 bg-white border border-olive/10 rounded-2xl" />
                    </div>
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
                        className="inline-flex items-center justify-center min-h-[44px] bg-olive text-white text-sm font-semibold px-6 rounded-xl"
                    >
                        Go to Sign In
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-linen text-charcoal py-8 px-4">
            <div className="max-w-3xl mx-auto space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="font-serif text-2xl sm:text-3xl font-bold">
                            {isArtisan
                                ? "Artisan Profile & Showcase"
                                : "My Profile"}
                        </h1>
                        <p className="text-sm text-charcoal/70 mt-1">
                            {isArtisan
                                ? "Customize your public artisan page and upload before & after work."
                                : "Manage your name, photo, and area so local artisans can reach you."}
                        </p>
                    </div>

                    {isArtisan && (
                        <Link
                            href={`/artisans/${user.uid}`}
                            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border border-olive/25 bg-white hover:bg-sage/40 text-olive text-xs font-semibold transition"
                        >
                            View Public Page →
                        </Link>
                    )}
                </div>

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
                        <div className="relative h-36 sm:h-44 bg-olive/80 flex items-end p-4">
                            <ImageWithFallback
                                src={coverPreview || coverImageUrl}
                                fallbackSrc={getTradeCoverPlaceholder(trade)}
                                alt={`${trade} cover`}
                                className="h-full w-full"
                                priority
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-charcoal/65 to-transparent" />
                            <label className="relative z-10 cursor-pointer bg-white/90 hover:bg-white text-charcoal text-xs font-semibold px-3.5 py-2 rounded-lg shadow-sm transition">
                                {coverFile
                                    ? "Cover selected ✓"
                                    : "Change Background Image"}
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) =>
                                        setCoverFile(
                                            e.target.files?.[0] || null,
                                        )
                                    }
                                />
                            </label>
                        </div>
                    )}

                    <div className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <ImageWithFallback
                                src={avatarPreview || avatarUrl}
                                fallbackSrc="/images/hero_sa_craftsman.jpg"
                                alt={`${name || "Your"} profile photo`}
                                className="h-16 w-16 shrink-0 rounded-2xl border border-olive/20"
                            />
                            <div className="space-y-1">
                                <p className="font-semibold text-sm">
                                    {name || "Your Name"}
                                </p>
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
                                        : "Upload profile photo"}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) =>
                                            setAvatarFile(
                                                e.target.files?.[0] || null,
                                            )
                                        }
                                    />
                                </label>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    Full Name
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

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    City / Town
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={city}
                                    onChange={(e) => setCity(e.target.value)}
                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    Suburb / Area
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={suburb}
                                    onChange={(e) => setSuburb(e.target.value)}
                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                />
                            </div>
                        </div>

                        {isArtisan && (
                            <>
                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Primary Trade
                                    </label>
                                    <select
                                        value={trade}
                                        onChange={(e) =>
                                            setTrade(e.target.value)
                                        }
                                        className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    >
                                        {TRADES.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Bio / About Your Work
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={bio}
                                        onChange={(e) => setBio(e.target.value)}
                                        placeholder="Tell customers about your experience, specialties, and work ethic..."
                                        className="w-full rounded-xl border border-olive/20 bg-linen/40 p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Qualifications / Certifications
                                        (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={qualifications}
                                        onChange={(e) =>
                                            setQualifications(e.target.value)
                                        }
                                        placeholder="e.g. Red Seal Plumber, Wireman's License, 8 Years Experience"
                                        className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                    />
                                </div>
                            </>
                        )}

                        <LoadingButton
                            loading={savingProfile}
                            loadingText="Saving profile..."
                            className="min-h-[44px] px-6 rounded-xl bg-olive hover:bg-olive-dark text-white text-sm font-semibold transition"
                        >
                            Save Changes
                        </LoadingButton>
                    </div>
                </form>

                {isArtisan && (
                    <section className="space-y-5">
                        <div>
                            <h2 className="font-serif text-xl font-bold">
                                Before &amp; After Work Showcase
                            </h2>
                            <p className="text-xs text-charcoal/70 mt-0.5">
                                Upload before/after photos or a short video (max
                                20MB) so customers can see the quality of your
                                work.
                            </p>
                        </div>

                        <form
                            onSubmit={handleAddWork}
                            className="form-enter bg-white border border-olive/15 rounded-2xl p-6 shadow-sm space-y-4"
                            aria-busy={savingWork}
                        >
                            <div>
                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                    Project Title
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
                                        accept="image/*"
                                        onChange={(e) =>
                                            setBeforeFile(
                                                e.target.files?.[0] || null,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        After Photo
                                    </label>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) =>
                                            setAfterFile(
                                                e.target.files?.[0] || null,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        Before &amp; After Video
                                    </label>
                                    <input
                                        type="file"
                                        accept="video/*"
                                        onChange={(e) =>
                                            setVideoFile(
                                                e.target.files?.[0] || null,
                                            )
                                        }
                                        className="w-full text-xs text-charcoal/70 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-sage file:text-olive file:font-semibold"
                                    />
                                </div>
                            </div>

                            <LoadingButton
                                loading={savingWork}
                                loadingText="Uploading media..."
                                className="min-h-[44px] px-5 rounded-xl bg-olive hover:bg-olive-dark text-white text-xs font-semibold transition"
                            >
                                + Add to Showcase
                            </LoadingButton>
                        </form>

                        {portfolio.length > 0 && (
                            <div className="space-y-4">
                                {portfolio.map((item) => (
                                    <div
                                        key={item.id}
                                        className="bg-white border border-olive/15 rounded-2xl p-5 shadow-sm space-y-3"
                                    >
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
                                                    handleDeleteWork(item.id)
                                                }
                                                className="text-xs text-red-600 hover:underline font-medium"
                                            >
                                                Remove
                                            </button>
                                        </div>

                                        {(item.beforeImageUrl ||
                                            item.afterImageUrl) && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {item.beforeImageUrl && (
                                                    <div className="space-y-1">
                                                        <span className="text-[11px] font-semibold uppercase text-charcoal/60">
                                                            Before
                                                        </span>
                                                        <img
                                                            src={
                                                                item.beforeImageUrl
                                                            }
                                                            alt={`${item.title} before`}
                                                            className="w-full h-44 object-cover rounded-xl border border-olive/10"
                                                        />
                                                    </div>
                                                )}
                                                {item.afterImageUrl && (
                                                    <div className="space-y-1">
                                                        <span className="text-[11px] font-semibold uppercase text-olive">
                                                            After
                                                        </span>
                                                        <img
                                                            src={
                                                                item.afterImageUrl
                                                            }
                                                            alt={`${item.title} after`}
                                                            className="w-full h-44 object-cover rounded-xl border border-olive/10"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {item.videoUrl && (
                                            <video
                                                src={item.videoUrl}
                                                controls
                                                className="w-full max-h-64 rounded-xl border border-olive/10 bg-charcoal/5"
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </div>
        </main>
    );
}
