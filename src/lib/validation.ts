export const REGEX = {
    // South African mobile: 0721234567, 082 123 4567, or +27721234567
    saPhone: /^(?:\+27|0)[6-8][0-9]{8}$/,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    name: /^[a-zA-Z\s'-]{2,60}$/,
    location: /^[a-zA-Z\s-]{2,50}$/,
    // Min 6 chars, at least 1 letter and 1 number
    password: /^(?=.*[A-Za-z])(?=.*\d).{6,}$/,
    jobTitle: /^.{4,100}$/,
};

export function cleanPhone(raw: string) {
    return raw.replace(/[\s-()]/g, "");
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
    if (
        !REGEX.location.test(data.city.trim()) ||
        !REGEX.location.test(data.suburb.trim())
    ) {
        return "City and suburb should only contain letters and spaces.";
    }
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
    if (
        !REGEX.location.test(data.city.trim()) ||
        !REGEX.location.test(data.suburb.trim())
    ) {
        return "Please enter a valid city and suburb.";
    }
    return null;
}
