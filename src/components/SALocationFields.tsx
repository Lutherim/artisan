"use client";

import {
    SA_CITIES,
    findCanonicalSACity,
    findCanonicalSASuburb,
    getSuburbsForCity,
} from "@/lib/sa-locations";

interface SALocationFieldsProps {
    city: string;
    suburb: string;
    onCityChange: (city: string) => void;
    onSuburbChange: (suburb: string) => void;
    cityError?: string;
    suburbError?: string;
    disabled?: boolean;
}

export default function SALocationFields({
    city,
    suburb,
    onCityChange,
    onSuburbChange,
    cityError,
    suburbError,
    disabled = false,
}: SALocationFieldsProps) {
    const canonicalCity = findCanonicalSACity(city) || "";
    const suburbs = canonicalCity ? getSuburbsForCity(canonicalCity) : [];
    const canonicalSuburb = canonicalCity
        ? findCanonicalSASuburb(canonicalCity, suburb) || ""
        : "";

    function handleCitySelect(nextCity: string) {
        onCityChange(nextCity);
        const nextSuburbs = getSuburbsForCity(nextCity);
        onSuburbChange(nextSuburbs[0] || "");
    }

    const selectCls = (hasErr?: string) =>
        `w-full min-h-[44px] rounded-xl border px-3 py-2.5 text-sm transition focus:outline-none focus:ring-2 ${
            hasErr
                ? "border-red-400 bg-red-50/40 focus:ring-red-400"
                : "border-olive/20 bg-linen/40 focus:ring-olive"
        }`;

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                    City / Town (South Africa) *
                </label>
                <select
                    required
                    disabled={disabled}
                    value={canonicalCity}
                    onChange={(e) => handleCitySelect(e.target.value)}
                    className={selectCls(cityError)}
                >
                    <option value="" disabled>
                        Select city or town...
                    </option>
                    {SA_CITIES.map((c) => (
                        <option key={c} value={c}>
                            {c}
                        </option>
                    ))}
                </select>
                {city && !canonicalCity && (
                    <p className="text-[11px] text-amber-700 mt-1">
                        Please select a verified SA city/town above.
                    </p>
                )}
                {cityError && (
                    <p className="text-[11px] text-red-600 mt-1">{cityError}</p>
                )}
            </div>

            <div>
                <label className="block text-xs font-medium text-charcoal/80 mb-1">
                    Suburb / Area *
                </label>
                <select
                    required
                    disabled={disabled || !canonicalCity}
                    value={canonicalSuburb}
                    onChange={(e) => onSuburbChange(e.target.value)}
                    className={selectCls(suburbError)}
                >
                    <option value="" disabled>
                        {canonicalCity
                            ? "Select suburb or area..."
                            : "Choose a city first"}
                    </option>
                    {suburbs.map((s) => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>
                {suburbError && (
                    <p className="text-[11px] text-red-600 mt-1">
                        {suburbError}
                    </p>
                )}
            </div>
        </div>
    );
}
