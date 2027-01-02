"use client";

import { useEffect } from "react";

export interface ToastState {
    type: "success" | "error";
    message: string;
}

interface ToastProps {
    toast: ToastState | null;
    onClose: () => void;
    durationMs?: number;
}

export default function Toast({
    toast,
    onClose,
    durationMs = 4500,
}: ToastProps) {
    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(onClose, durationMs);
        return () => clearTimeout(timer);
    }, [toast, durationMs, onClose]);

    if (!toast) return null;

    const isSuccess = toast.type === "success";

    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-[60] modal-enter"
        >
            <div
                className={`flex items-start gap-3 rounded-2xl px-4 py-3.5 shadow-xl border backdrop-blur-md ${
                    isSuccess
                        ? "bg-olive text-white border-olive-dark/40"
                        : "bg-red-700 text-white border-red-900/30"
                }`}
            >
                <span className="mt-0.5 shrink-0" aria-hidden="true">
                    {isSuccess ? (
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-5 h-5 text-sage"
                        >
                            <path
                                fillRule="evenodd"
                                d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z"
                                clipRule="evenodd"
                            />
                        </svg>
                    ) : (
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-5 h-5 text-red-100"
                        >
                            <path
                                fillRule="evenodd"
                                d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z"
                                clipRule="evenodd"
                            />
                        </svg>
                    )}
                </span>

                <p className="text-xs sm:text-sm font-medium leading-snug flex-1">
                    {toast.message}
                </p>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Dismiss notification"
                    className="text-white/80 hover:text-white text-sm leading-none p-1 shrink-0"
                >
                    ✕
                </button>
            </div>
        </div>
    );
}
