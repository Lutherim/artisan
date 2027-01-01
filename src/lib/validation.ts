import { ALLOWED_TRADES } from "@/lib/trades";
import { findCanonicalSACity, findCanonicalSASuburb } from "@/lib/sa-locations";

export const REGEX = {
    // South African mobile: 0721234567, 082 123 4567, or +27721234567
    saPhone: /^(?:\+27|0)[6-8][0-9]{8}$/,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    name: /^[a-zA-Z\s'-]{2,60}$/,
    location: /^[a-zA-Z0-9\s'-]{2,60}$/,
    // Min 6 chars, at least 1 letter and 1 number
    password: /^(?=.*[A-Za-z])(?=.*\d).{6,}$/,
    jobTitle: /^.{4,100}$/,
    // Whole numbers only (0 to 99,999,999) — blocks letters, symbols, script tags
    budget: /^\d{1,8}$/,
    mediaExtension: /\.(jpe?g|png|webp|avif|mp4|webm|mov)$/i,
    imageExtension: /\.(jpe?g|png|webp|avif)$/i,
};

const ALLOWED_IMAGE_MIME = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
]);

const ALLOWED_MEDIA_MIME = new Set([
    ...ALLOWED_IMAGE_MIME,
    "video/mp4",
    "video/webm",
    "video/quicktime",
]);

export function cleanPhone(raw: string) {
    return raw.replace(/[\s-()]/g, "");
}

/**
 * Strips angle brackets and control characters to harden user text against XSS/injection.
 */
export function sanitizeText(raw: string, maxLength = 5000): string {
    return raw
        .replace(/[<>]/g, "")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .trim()
        .slice(0, maxLength);
}

export function validateBudgetInput(
    raw: string,
    required = true,
): string | null {
    const trimmed = raw.trim();
    if (!trimmed) {
        return required
            ? "Enter an estimated budget using numbers only."
            : null;
    }
    if (!REGEX.budget.test(trimmed)) {
        return "Budget must contain whole numbers only (e.g. 650).";
    }
    return null;
}

export function validateMediaFile(
    file: File | null,
    mode: "imageOnly" | "imageOrVideo" = "imageOrVideo",
    maxSizeMB = 20,
): string | null {
    if (!file) return null;
    const allowedMime =
        mode === "imageOnly" ? ALLOWED_IMAGE_MIME : ALLOWED_MEDIA_MIME;
    const extRegex =
        mode === "imageOnly" ? REGEX.imageExtension : REGEX.mediaExtension;

    if (!allowedMime.has(file.type) || !extRegex.test(file.name)) {
        return mode === "imageOnly"
            ? "Please upload a valid image file (JPG, PNG, WEBP, or AVIF)."
            : "Please upload a valid photo or video (JPG, PNG, WEBP, AVIF, MP4, WEBM, or MOV).";
    }
    if (file.size <= 0) {
        return "The selected file is empty.";
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
        return `File is too large. Maximum allowed size is ${maxSizeMB}MB.`;
    }
    return null;
}

export function validateSALocation(
    city: string,
    suburb: string,
): string | null {
    const canonicalCity = findCanonicalSACity(city);
    if (!canonicalCity) {
        return "Please choose a real South African city or town from the list.";
    }
    const canonicalSuburb = findCanonicalSASuburb(canonicalCity, suburb);
    if (!canonicalSuburb) {
        return `Please choose a valid suburb/area in ${canonicalCity} from the list.`;
    }
    return null;
}

export function parseAdditionalTrades(raw?: string | null): string[] {
    if (!raw) return [];
    return raw
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && ALLOWED_TRADES.has(t));
}

export function serializeAdditionalTrades(
    trades: string[] | undefined,
    primaryTrade?: string,
): string | null {
    if (!trades || trades.length === 0) return null;
    const unique = Array.from(
        new Set(
            trades
                .map((t) => t.trim())
                .filter(
                    (t) =>
                        t.length > 0 &&
                        ALLOWED_TRADES.has(t) &&
                        t !== primaryTrade,
                ),
        ),
    ).slice(0, 8);
    return unique.length > 0 ? unique.join(",") : null;
}

export function validateSignupForm(data: {
    name: string;
    phone: string;
    email: string;
    password?: string;
    city: string;
    suburb: string;
}) {
    if (!REGEX.name.test(data.name.trim())) {
        return "Please enter a valid full name (letters only, 2–60 characters).";
    }
    if (!REGEX.saPhone.test(cleanPhone(data.phone))) {
        return "Enter a valid South African phone number (e.g. 072 123 4567).";
    }
    if (!REGEX.email.test(data.email.trim())) {
        return "Please enter a valid email address.";
    }
    if (data.password !== undefined && !REGEX.password.test(data.password)) {
        return "Password must be at least 6 characters with at least 1 letter and 1 number.";
    }
    const locErr = validateSALocation(data.city, data.suburb);
    if (locErr) return locErr;
    return null;
}

export function validateJobForm(data: {
    title: string;
    city: string;
    suburb: string;
    description: string;
    hasMedia: boolean;
}) {
    if (!REGEX.jobTitle.test(data.title.trim())) {
        return "Job title must be between 4 and 100 characters.";
    }
    if (!data.description.trim() && !data.hasMedia) {
        return "Please write a short description or attach a photo/video.";
    }
    const locErr = validateSALocation(data.city, data.suburb);
    if (locErr) return locErr;
    return null;
}
