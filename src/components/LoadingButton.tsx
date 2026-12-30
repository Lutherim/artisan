import type { ButtonHTMLAttributes, ReactNode } from "react";

interface LoadingButtonProps
    extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
    loading: boolean;
    loadingText: string;
    children: ReactNode;
}

export default function LoadingButton({
    loading,
    loadingText,
    children,
    disabled,
    className = "",
    type = "submit",
    ...props
}: LoadingButtonProps) {
    return (
        <button
            {...props}
            type={type}
            disabled={disabled || loading}
            aria-busy={loading}
            className={`inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-65 ${className}`}
        >
            {loading && <span className="loading-spinner" aria-hidden="true" />}
            <span>{loading ? loadingText : children}</span>
        </button>
    );
}
