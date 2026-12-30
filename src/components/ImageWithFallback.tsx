"use client";

import Image from "next/image";
import { useState } from "react";

interface ImageWithFallbackProps {
    src?: string | null;
    fallbackSrc: string;
    alt: string;
    className?: string;
    priority?: boolean;
    sizes?: string;
}

/**
 * Displays local or Cloudinary images and gracefully falls back to a local
 * trade image when the source is missing or cannot be loaded.
 */
export default function ImageWithFallback({
    src,
    fallbackSrc,
    alt,
    className = "",
    priority = false,
    sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
}: ImageWithFallbackProps) {
    const [useFallback, setUseFallback] = useState(!src);
    const [fallbackFailed, setFallbackFailed] = useState(false);
    const imageSrc = useFallback ? fallbackSrc : src;

    return (
        <div className={`relative overflow-hidden bg-sage ${className}`}>
            {!fallbackFailed && imageSrc ? (
                <Image
                    src={imageSrc}
                    alt={alt}
                    fill
                    sizes={sizes}
                    priority={priority}
                    unoptimized={/^(https?:|blob:|data:)/.test(imageSrc)}
                    className="object-cover"
                    onError={() => {
                        if (!useFallback) {
                            setUseFallback(true);
                        } else {
                            setFallbackFailed(true);
                        }
                    }}
                />
            ) : (
                <div
                    className="absolute inset-0 flex items-center justify-center bg-sage text-olive"
                    role="img"
                    aria-label={alt}
                >
                    <span className="font-serif text-3xl font-semibold">
                        {alt.trim().charAt(0).toUpperCase() || "S"}
                    </span>
                </div>
            )}
        </div>
    );
}
