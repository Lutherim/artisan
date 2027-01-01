"use client";

import { useState } from "react";

interface UserAvatarWithStatusProps {
    src?: string | null;
    name: string;
    lastSeenAt?: Date | string | null;
    size?: "sm" | "md" | "lg";
    showStatusText?: boolean;
}

const ONLINE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export function isUserOnline(lastSeenAt?: Date | string | null): boolean {
    if (!lastSeenAt) return false;
    const timestamp =
        lastSeenAt instanceof Date
            ? lastSeenAt.getTime()
            : new Date(lastSeenAt).getTime();
    if (Number.isNaN(timestamp)) return false;
    return Date.now() - timestamp <= ONLINE_WINDOW_MS;
}

export function OnlineStatusPill({
    lastSeenAt,
}: {
    lastSeenAt?: Date | string | null;
}) {
    const online = isUserOnline(lastSeenAt);

    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                online
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-stone-100 text-charcoal/60 border border-stone-200"
            }`}
        >
            <span className="relative flex h-2 w-2">
                {online && (
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                )}
                <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                        online ? "bg-emerald-500" : "bg-stone-400"
                    }`}
                />
            </span>
            {online ? "Online" : "Offline"}
        </span>
    );
}

export default function UserAvatarWithStatus({
    src,
    name,
    lastSeenAt,
    size = "md",
    showStatusText = false,
}: UserAvatarWithStatusProps) {
    const [imgFailed, setImgFailed] = useState(false);
    const online = isUserOnline(lastSeenAt);

    const initials = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");

    const sizeStyles = {
        sm: { box: "w-9 h-9 text-xs", dot: "w-2.5 h-2.5" },
        md: { box: "w-11 h-11 text-sm", dot: "w-3 h-3" },
        lg: { box: "w-14 h-14 text-base", dot: "w-3.5 h-3.5" },
    }[size];

    return (
        <div className="inline-flex items-center gap-2.5 shrink-0">
            <div
                className="relative inline-block"
                title={online ? `${name} is online` : `${name} is offline`}
            >
                <div
                    className={`${sizeStyles.box} rounded-full overflow-hidden border border-olive/20 bg-sage flex items-center justify-center font-serif font-bold text-olive shadow-xs`}
                >
                    {src && !imgFailed ? (
                        <img
                            src={src}
                            alt={name}
                            onError={() => setImgFailed(true)}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <span>{initials || "S"}</span>
                    )}
                </div>

                <span
                    aria-label={online ? "Online" : "Offline"}
                    className={`absolute -bottom-0.5 -right-0.5 ${sizeStyles.dot} rounded-full ring-2 ring-white ${
                        online ? "bg-emerald-500" : "bg-stone-400"
                    }`}
                >
                    {online && (
                        <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-75" />
                    )}
                </span>
            </div>

            {showStatusText && <OnlineStatusPill lastSeenAt={lastSeenAt} />}
        </div>
    );
}
