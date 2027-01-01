"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithPopup,
    sendPasswordResetEmail,
    updateProfile,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { syncUserToNeon } from "@/actions/auth";
import { getUserRole } from "@/actions/offers";
import { cleanPhone, REGEX } from "@/lib/validation";
import { STANDARD_TRADES, SMALL_JOB_CATEGORIES } from "@/lib/trades";

const ACCOUNT_FLAG_KEY = "skillfinder_has_account";
const RESET_COOLDOWN_KEY = "skillfinder_reset_until";
const RESET_COOLDOWN_SECONDS = 60;

type AccountType = "customer" | "artisan" | "business";

type FieldErrors = Partial<
    Record<
        | "name"
        | "businessName"
        | "phone"
        | "city"
        | "suburb"
        | "email"
        | "password",
        string
    >
>;

function GoogleIcon() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="w-5 h-5 shrink-0"
        >
            <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
            />
            <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
            />
            <path
                fill="#FBBC05"
                d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
            />
            <path
                fill="#EA4335"
                d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
            />
        </svg>
    );
}

function generateStrongPassword() {
    const words = ["Skill", "Craft", "Build", "Fix", "Trade", "Work", "Pro"];
    const symbols = ["!", "@", "#", "$"];
    const word = words[Math.floor(Math.random() * words.length)];
    const num = Math.floor(100 + Math.random() * 900);
    const sym = symbols[Math.floor(Math.random() * symbols.length)];
    const extra = Math.random().toString(36).slice(2, 4);
    return `${word}${num}${sym}${extra}`;
}

export default function LoginPage() {
    const router = useRouter();
    const [mode, setMode] = useState<"signin" | "signup" | "reset">("signup");
    const [accountType, setAccountType] = useState<AccountType>("customer");

    const [name, setName] = useState("");
    const [businessName, setBusinessName] = useState("");
    const [registrationNumber, setRegistrationNumber] = useState("");
    const [teamSize, setTeamSize] = useState(2);
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [city, setCity] = useState("");
    const [suburb, setSuburb] = useState("");
    const [trade, setTrade] = useState<string>(STANDARD_TRADES[0]);

    const [showPassword, setShowPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
    const [shaking, setShaking] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resetMessage, setResetMessage] = useState<string | null>(null);
    const [resetCooldown, setResetCooldown] = useState(0);

    const isProvider = accountType === "artisan" || accountType === "business";
    const isBusiness = accountType === "business";

    useEffect(() => {
        try {
            if (localStorage.getItem(ACCOUNT_FLAG_KEY) === "true") {
                setMode("signin");
            }
            const until = Number(
                localStorage.getItem(RESET_COOLDOWN_KEY) || "0",
            );
            const remaining = Math.ceil((until - Date.now()) / 1000);
            if (remaining > 0) {
                setResetCooldown(remaining);
            }
        } catch {
            // Ignore storage restrictions
        }
    }, []);

    useEffect(() => {
        if (resetCooldown <= 0) return;
        const timer = setInterval(() => {
            setResetCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [resetCooldown]);

    function triggerShake() {
        setShaking(false);
        requestAnimationFrame(() => {
            setShaking(true);
            setTimeout(() => setShaking(false), 400);
        });
    }

    function validateField(
        field: keyof FieldErrors,
        value: string,
    ): string | undefined {
        switch (field) {
            case "name":
                if (!REGEX.name.test(value.trim())) {
                    return "Enter a valid full name (letters only, 2–60 characters).";
                }
                return undefined;
            case "businessName":
                if (value.trim().length < 2 || value.trim().length > 100) {
                    return "Enter your business name (2–100 characters).";
                }
                return undefined;
            case "phone":
                if (!REGEX.saPhone.test(cleanPhone(value))) {
                    return "Use a valid SA number (e.g. 072 123 4567 or +27721234567).";
                }
                return undefined;
            case "city":
                if (!REGEX.location.test(value.trim())) {
                    return "City should only contain letters and spaces.";
                }
                return undefined;
            case "suburb":
                if (!REGEX.location.test(value.trim())) {
                    return "Suburb should only contain letters and spaces.";
                }
                return undefined;
            case "email":
                if (!REGEX.email.test(value.trim())) {
                    return "Enter a valid email address (e.g. name@example.com).";
                }
                return undefined;
            case "password":
                if (mode === "signup" && !REGEX.password.test(value)) {
                    return "Min 6 characters with at least 1 letter and 1 number.";
                }
                if (mode === "signin" && value.length < 6) {
                    return "Password must be at least 6 characters.";
                }
                return undefined;
        }
    }

    function handleBlur(field: keyof FieldErrors, value: string) {
        if (!value) return;
        const msg = validateField(field, value);
        setFieldErrors((prev) => ({ ...prev, [field]: msg }));
        if (msg) triggerShake();
    }

    function clearFieldError(field: keyof FieldErrors) {
        if (fieldErrors[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
        }
    }

    function switchMode(nextMode: "signin" | "signup" | "reset") {
        setMode(nextMode);
        setError(null);
        setResetMessage(null);
        setFieldErrors({});
    }

    function handleAccountTypeChange(nextType: AccountType) {
        setAccountType(nextType);
        clearFieldError("businessName");
        setError(null);
    }

    function handleSuggestPassword() {
        const suggested = generateStrongPassword();
        setPassword(suggested);
        setShowPassword(true);
        clearFieldError("password");
    }

    function redirectAfterAuth(
        isArtisanUser: boolean,
        userCity: string | null,
    ) {
        try {
            localStorage.setItem(ACCOUNT_FLAG_KEY, "true");
            localStorage.setItem(
                "skillfinder_user_role",
                isArtisanUser ? "artisan" : "customer",
            );
            if (userCity) {
                localStorage.setItem("skillfinder_user_city", userCity);
            }
        } catch {
            // Ignore storage restrictions
        }

        if (isArtisanUser) {
            router.push("/dashboard");
        } else if (userCity) {
            router.push(`/?city=${encodeURIComponent(userCity)}`);
        } else {
            router.push("/");
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        setResetMessage(null);

        if (mode === "reset") {
            if (resetCooldown > 0) {
                setError(
                    `Please wait ${resetCooldown}s before requesting another link.`,
                );
                return;
            }

            const emailErr = validateField("email", email);
            if (emailErr) {
                setFieldErrors({ email: emailErr });
                triggerShake();
                return;
            }

            setLoading(true);
            try {
                await sendPasswordResetEmail(auth, email.trim());
                const until = Date.now() + RESET_COOLDOWN_SECONDS * 1000;
                localStorage.setItem(RESET_COOLDOWN_KEY, String(until));
                setResetCooldown(RESET_COOLDOWN_SECONDS);
                setResetMessage(
                    `Password reset link sent to ${email.trim()}. Check your inbox and spam folder.`,
                );
            } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : "";
                setError(
                    msg.includes("auth/user-not-found")
                        ? "No account found with that email address."
                        : "Could not send reset email. Please check the email and try again.",
                );
                triggerShake();
            } finally {
                setLoading(false);
            }
            return;
        }

        const errors: FieldErrors = {};
        if (mode === "signup") {
            const nameErr = validateField("name", name);
            const phoneErr = validateField("phone", phone);
            const cityErr = validateField("city", city);
            const suburbErr = validateField("suburb", suburb);
            if (nameErr) errors.name = nameErr;
            if (phoneErr) errors.phone = phoneErr;
            if (cityErr) errors.city = cityErr;
            if (suburbErr) errors.suburb = suburbErr;
            if (isBusiness) {
                const bizErr = validateField("businessName", businessName);
                if (bizErr) errors.businessName = bizErr;
            }
        }

        const emailErr = validateField("email", email);
        const passwordErr = validateField("password", password);
        if (emailErr) errors.email = emailErr;
        if (passwordErr) errors.password = passwordErr;

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            triggerShake();
            return;
        }

        setLoading(true);
        try {
            if (mode === "signin") {
                const credential = await signInWithEmailAndPassword(
                    auth,
                    email.trim(),
                    password,
                );
                const idToken = await credential.user.getIdToken();
                const profile = await getUserRole(idToken);
                redirectAfterAuth(profile.isArtisan, profile.city);
                return;
            }

            const credential = await createUserWithEmailAndPassword(
                auth,
                email.trim(),
                password,
            );
            await updateProfile(credential.user, {
                displayName: isBusiness ? businessName.trim() : name.trim(),
            });
            const idToken = await credential.user.getIdToken();

            await syncUserToNeon({
                idToken,
                name: name.trim(),
                phone: cleanPhone(phone),
                role: isProvider ? "artisan" : "customer",
                city: city.trim(),
                suburb: suburb.trim(),
                trade: isProvider ? trade : undefined,
                isBusiness,
                businessName: isBusiness ? businessName.trim() : undefined,
                registrationNumber:
                    isBusiness && registrationNumber.trim()
                        ? registrationNumber.trim()
                        : undefined,
                defaultTeamSize: isBusiness ? teamSize : 1,
            });

            redirectAfterAuth(isProvider, city.trim());
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : "Something went wrong.";
            if (message.includes("auth/email-already-in-use")) {
                setError(
                    "That email is already registered. Try signing in instead.",
                );
            } else if (message.includes("auth/invalid-credential")) {
                setError("Incorrect email or password.");
            } else {
                setError(message);
            }
            triggerShake();
        } finally {
            setLoading(false);
        }
    }

    async function handleGoogleAuth() {
        setError(null);
        setResetMessage(null);

        if (mode === "signup") {
            const errors: FieldErrors = {};
            const phoneErr = validateField("phone", phone);
            const cityErr = validateField("city", city);
            const suburbErr = validateField("suburb", suburb);
            if (phoneErr) errors.phone = phoneErr;
            if (cityErr) errors.city = cityErr;
            if (suburbErr) errors.suburb = suburbErr;
            if (isBusiness) {
                const bizErr = validateField("businessName", businessName);
                if (bizErr) errors.businessName = bizErr;
            }

            if (Object.keys(errors).length > 0) {
                setFieldErrors(errors);
                setError(
                    isBusiness
                        ? "Fill in your business name, phone number, city, and suburb first."
                        : "Fill in your phone number, city, and suburb first.",
                );
                triggerShake();
                return;
            }
        }

        setLoading(true);
        try {
            const provider = new GoogleAuthProvider();
            const credential = await signInWithPopup(auth, provider);
            const idToken = await credential.user.getIdToken();

            if (mode === "signup") {
                await syncUserToNeon({
                    idToken,
                    name:
                        name.trim() ||
                        credential.user.displayName ||
                        "New User",
                    phone: cleanPhone(phone),
                    role: isProvider ? "artisan" : "customer",
                    city: city.trim(),
                    suburb: suburb.trim(),
                    trade: isProvider ? trade : undefined,
                    isBusiness,
                    businessName: isBusiness ? businessName.trim() : undefined,
                    registrationNumber:
                        isBusiness && registrationNumber.trim()
                            ? registrationNumber.trim()
                            : undefined,
                    defaultTeamSize: isBusiness ? teamSize : 1,
                });
                redirectAfterAuth(isProvider, city.trim());
            } else {
                const profile = await getUserRole(idToken);
                redirectAfterAuth(profile.isArtisan, profile.city);
            }
        } catch (err: unknown) {
            setError(
                err instanceof Error ? err.message : "Google sign-in failed.",
            );
        } finally {
            setLoading(false);
        }
    }

    const inputClass = (field: keyof FieldErrors) =>
        `w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-sm transition focus:outline-none focus:ring-2 ${
            fieldErrors[field]
                ? `border-red-400 bg-red-50/40 focus:ring-red-400 ${shaking ? "animate-shake" : ""}`
                : "border-olive/20 bg-linen/40 focus:ring-olive"
        }`;

    const accountButtonLabel =
        accountType === "business"
            ? "Create Business Account"
            : accountType === "artisan"
              ? "Create Artisan Account"
              : "Create Customer Account";

    return (
        <main className="relative min-h-screen overflow-hidden bg-linen text-charcoal flex items-center justify-center px-4 py-10">
            <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-6px); }
          40%, 80% { transform: translateX(6px); }
        }
        .animate-shake {
          animation: shake 0.35s ease-in-out;
        }
      `}</style>

            <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-sage/80 blur-3xl animate-pulse"
                style={{ animationDuration: "7s" }}
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#C88A3B]/20 blur-3xl animate-pulse"
                style={{ animationDuration: "10s" }}
            />

            <div className="relative z-10 w-full max-w-md bg-white border border-olive/15 rounded-2xl shadow-lg overflow-hidden">
                {/* Top Banner */}
                <div
                    className="relative px-6 py-8 text-white bg-cover bg-center"
                    style={{
                        backgroundImage:
                            "linear-gradient(135deg, rgba(31,36,33,0.72), rgba(74,93,78,0.88)), url('/images/hero_sa_craftsman.jpg')",
                    }}
                >
                    <div className="flex items-center gap-2 mb-3">
                        <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-[#C88A3B] to-[#4A5D4E] text-white shadow-sm">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="w-4 h-4"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M12.963 2.286a.75.75 0 0 0-1.071-.136 9.742 9.742 0 0 0-3.539 6.176 7.547 7.547 0 0 1-1.705-1.715.75.75 0 0 0-1.152-.082A9 9 0 1 0 15.68 4.534a7.46 7.46 0 0 1-2.717-2.248ZM15.75 14.25a3.75 3.75 0 1 1-7.313-1.172c.628.465 1.35.81 2.133 1a5.99 5.99 0 0 1 1.925-3.546 3.75 3.75 0 0 1 3.255 3.718Z"
                                    clipRule="evenodd"
                                />
                            </svg>
                        </span>
                        <span className="font-serif text-lg font-bold tracking-tight text-linen">
                            SkillFinder
                        </span>
                    </div>

                    <h1 className="font-serif text-2xl font-bold">
                        {mode === "signup"
                            ? "Create Your Account"
                            : mode === "reset"
                              ? "Reset Password"
                              : "Sign In"}
                    </h1>
                    <p className="text-xs sm:text-sm text-linen/85 mt-1">
                        {mode === "signup"
                            ? accountType === "business"
                                ? "Register your trade business to showcase your team, projects, and win local clients."
                                : accountType === "artisan"
                                  ? "Join as a solo artisan to receive direct offers and accept jobs in your area."
                                  : "Hire trusted local artisans & trade businesses for big projects or small fixes."
                            : mode === "reset"
                              ? "Enter your email address and we'll send you a password reset link."
                              : "Welcome back! Sign in to continue."}
                    </p>
                </div>

                {/* Form Body */}
                <div className="p-6 sm:p-7 space-y-5">
                    {error && (
                        <div
                            className={`bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-xl px-4 py-3 ${
                                shaking ? "animate-shake" : ""
                            }`}
                        >
                            {error}
                        </div>
                    )}

                    {resetMessage && (
                        <div className="bg-sage/70 border border-olive/25 text-olive text-xs sm:text-sm rounded-xl px-4 py-3">
                            {resetMessage}
                        </div>
                    )}

                    <form
                        onSubmit={handleSubmit}
                        noValidate
                        className="form-enter space-y-4"
                        aria-busy={loading}
                    >
                        {mode === "signup" && (
                            <>
                                {/* 3-Role Radio Selector */}
                                <fieldset className="space-y-2">
                                    <legend className="text-xs font-semibold text-charcoal/80">
                                        I am registering as a:
                                    </legend>
                                    <div className="grid grid-cols-3 gap-2">
                                        {(
                                            [
                                                {
                                                    value: "customer",
                                                    title: "Customer",
                                                    sub: "Post & hire",
                                                },
                                                {
                                                    value: "artisan",
                                                    title: "Artisan",
                                                    sub: "Solo pro",
                                                },
                                                {
                                                    value: "business",
                                                    title: "Business",
                                                    sub: "Company / crew",
                                                },
                                            ] as const
                                        ).map((opt) => {
                                            const active =
                                                accountType === opt.value;
                                            return (
                                                <label
                                                    key={opt.value}
                                                    className={`cursor-pointer rounded-xl border p-2.5 transition flex flex-col justify-between gap-1 ${
                                                        active
                                                            ? "border-olive bg-sage/65 text-olive ring-1 ring-olive/30"
                                                            : "border-olive/15 bg-white hover:border-olive/40 text-charcoal"
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span className="font-semibold text-xs">
                                                            {opt.title}
                                                        </span>
                                                        <input
                                                            type="radio"
                                                            name="accountType"
                                                            value={opt.value}
                                                            checked={active}
                                                            onChange={() =>
                                                                handleAccountTypeChange(
                                                                    opt.value,
                                                                )
                                                            }
                                                            className="accent-olive w-3.5 h-3.5 cursor-pointer"
                                                        />
                                                    </div>
                                                    <span className="text-[11px] text-charcoal/65 leading-tight">
                                                        {opt.sub}
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </fieldset>

                                {/* Business-Specific Fields */}
                                {isBusiness && (
                                    <div className="rounded-xl bg-linen/70 border border-olive/15 p-3.5 space-y-3">
                                        <div>
                                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                                Business / Company Name *
                                            </label>
                                            <input
                                                type="text"
                                                value={businessName}
                                                onChange={(e) => {
                                                    setBusinessName(
                                                        e.target.value,
                                                    );
                                                    clearFieldError(
                                                        "businessName",
                                                    );
                                                }}
                                                onBlur={() =>
                                                    handleBlur(
                                                        "businessName",
                                                        businessName,
                                                    )
                                                }
                                                placeholder="e.g. Plumbing Pros Polokwane"
                                                className={inputClass(
                                                    "businessName",
                                                )}
                                            />
                                            {fieldErrors.businessName && (
                                                <p className="text-[11px] text-red-600 mt-1">
                                                    {fieldErrors.businessName}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                                    Reg. No (Optional)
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
                                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3 text-xs focus:outline-none focus:ring-2 focus:ring-olive"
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
                                                    value={teamSize}
                                                    onChange={(e) =>
                                                        setTeamSize(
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
                                                    className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        {isBusiness
                                            ? "Contact Person Full Name"
                                            : "Full Name"}
                                    </label>
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => {
                                            setName(e.target.value);
                                            clearFieldError("name");
                                        }}
                                        onBlur={() => handleBlur("name", name)}
                                        placeholder="e.g. Thabo Mokoena"
                                        className={inputClass("name")}
                                    />
                                    {fieldErrors.name && (
                                        <p className="text-[11px] text-red-600 mt-1">
                                            {fieldErrors.name}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                        WhatsApp / Phone Number
                                    </label>
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => {
                                            setPhone(e.target.value);
                                            clearFieldError("phone");
                                        }}
                                        onBlur={() =>
                                            handleBlur("phone", phone)
                                        }
                                        placeholder="e.g. 072 123 4567"
                                        className={inputClass("phone")}
                                    />
                                    {fieldErrors.phone && (
                                        <p className="text-[11px] text-red-600 mt-1">
                                            {fieldErrors.phone}
                                        </p>
                                    )}
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                            City / Town
                                        </label>
                                        <input
                                            type="text"
                                            value={city}
                                            onChange={(e) => {
                                                setCity(e.target.value);
                                                clearFieldError("city");
                                            }}
                                            onBlur={() =>
                                                handleBlur("city", city)
                                            }
                                            placeholder="e.g. Polokwane"
                                            className={inputClass("city")}
                                        />
                                        {fieldErrors.city && (
                                            <p className="text-[11px] text-red-600 mt-1">
                                                {fieldErrors.city}
                                            </p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                            Suburb / Area
                                        </label>
                                        <input
                                            type="text"
                                            value={suburb}
                                            onChange={(e) => {
                                                setSuburb(e.target.value);
                                                clearFieldError("suburb");
                                            }}
                                            onBlur={() =>
                                                handleBlur("suburb", suburb)
                                            }
                                            placeholder="e.g. Flora Park"
                                            className={inputClass("suburb")}
                                        />
                                        {fieldErrors.suburb && (
                                            <p className="text-[11px] text-red-600 mt-1">
                                                {fieldErrors.suburb}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {isProvider && (
                                    <div>
                                        <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                            {isBusiness
                                                ? "Primary Business Trade / Service"
                                                : "Primary Trade"}
                                        </label>
                                        <select
                                            value={trade}
                                            onChange={(e) =>
                                                setTrade(e.target.value)
                                            }
                                            className="w-full min-h-[44px] rounded-xl border border-olive/20 bg-linen/40 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-olive"
                                        >
                                            <optgroup label="Standard Trades">
                                                {STANDARD_TRADES.map((t) => (
                                                    <option key={t} value={t}>
                                                        {t}
                                                    </option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Small & Quick Fixes">
                                                {SMALL_JOB_CATEGORIES.map(
                                                    (t) => (
                                                        <option
                                                            key={t}
                                                            value={t}
                                                        >
                                                            {t}
                                                        </option>
                                                    ),
                                                )}
                                            </optgroup>
                                        </select>
                                    </div>
                                )}
                            </>
                        )}

                        <div>
                            <label className="block text-xs font-medium text-charcoal/80 mb-1">
                                Email Address
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => {
                                    setEmail(e.target.value);
                                    clearFieldError("email");
                                }}
                                onBlur={() => handleBlur("email", email)}
                                placeholder="you@example.com"
                                className={inputClass("email")}
                            />
                            {fieldErrors.email && (
                                <p className="text-[11px] text-red-600 mt-1">
                                    {fieldErrors.email}
                                </p>
                            )}
                        </div>

                        {mode !== "reset" && (
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-medium text-charcoal/80">
                                        Password
                                    </label>
                                    {mode === "signup" && (
                                        <button
                                            type="button"
                                            onClick={handleSuggestPassword}
                                            className="text-[11px] font-semibold text-olive hover:underline"
                                        >
                                            Suggest strong password
                                        </button>
                                    )}
                                </div>
                                <div className="relative">
                                    <input
                                        type={
                                            showPassword ? "text" : "password"
                                        }
                                        value={password}
                                        onChange={(e) => {
                                            setPassword(e.target.value);
                                            clearFieldError("password");
                                        }}
                                        onBlur={() =>
                                            handleBlur("password", password)
                                        }
                                        placeholder={
                                            mode === "signup"
                                                ? "Min 6 chars (letters & numbers)"
                                                : "Enter your password"
                                        }
                                        className={`${inputClass("password")} pr-11`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowPassword((prev) => !prev)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/55 hover:text-olive p-1"
                                    >
                                        {showPassword ? (
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={1.8}
                                                stroke="currentColor"
                                                className="w-5 h-5"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88"
                                                />
                                            </svg>
                                        ) : (
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={1.8}
                                                stroke="currentColor"
                                                className="w-5 h-5"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
                                                />
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                                                />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.password && (
                                    <p className="text-[11px] text-red-600 mt-1">
                                        {fieldErrors.password}
                                    </p>
                                )}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={
                                loading ||
                                (mode === "reset" && resetCooldown > 0)
                            }
                            className="w-full min-h-[44px] bg-olive hover:bg-olive-dark disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl transition"
                        >
                            {loading ? (
                                <span className="inline-flex items-center justify-center gap-2">
                                    <span
                                        className="loading-spinner"
                                        aria-hidden="true"
                                    />
                                    Please wait...
                                </span>
                            ) : mode === "reset" ? (
                                resetCooldown > 0 ? (
                                    `Resend available in ${resetCooldown}s`
                                ) : (
                                    "Send Reset Link"
                                )
                            ) : mode === "signup" ? (
                                accountButtonLabel
                            ) : (
                                "Sign In"
                            )}
                        </button>
                    </form>

                    {mode !== "reset" && (
                        <>
                            <div className="relative flex items-center py-0.5">
                                <div className="flex-grow border-t border-olive/15" />
                                <span className="mx-3 text-xs text-charcoal/50">
                                    or
                                </span>
                                <div className="flex-grow border-t border-olive/15" />
                            </div>

                            <button
                                type="button"
                                onClick={handleGoogleAuth}
                                disabled={loading}
                                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 bg-white hover:bg-sage/40 border border-olive/25 text-charcoal font-semibold py-2.5 rounded-xl text-sm transition shadow-xs disabled:opacity-60"
                            >
                                <GoogleIcon />
                                <span>Continue with Google</span>
                            </button>
                        </>
                    )}

                    {/* Bottom Actions */}
                    <div className="pt-2 border-t border-olive/10 flex flex-col items-center gap-2 text-xs text-charcoal/70">
                        {mode === "signin" && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => switchMode("reset")}
                                    className="text-olive font-semibold hover:underline"
                                >
                                    Forgot password?
                                </button>
                                <p>
                                    Want to create another account?{" "}
                                    <button
                                        type="button"
                                        onClick={() => switchMode("signup")}
                                        className="text-olive font-semibold hover:underline"
                                    >
                                        Sign up
                                    </button>
                                </p>
                            </>
                        )}

                        {mode === "signup" && (
                            <p>
                                Already have an account?{" "}
                                <button
                                    type="button"
                                    onClick={() => switchMode("signin")}
                                    className="text-olive font-semibold hover:underline"
                                >
                                    Sign in
                                </button>
                            </p>
                        )}

                        {mode === "reset" && (
                            <button
                                type="button"
                                onClick={() => switchMode("signin")}
                                className="text-olive font-semibold hover:underline"
                            >
                                ← Back to Sign In
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}
