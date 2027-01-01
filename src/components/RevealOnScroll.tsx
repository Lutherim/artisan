"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface RevealOnScrollProps {
    children: ReactNode;
    className?: string;
    delayMs?: number;
}

export default function RevealOnScroll({
    children,
    className = "",
    delayMs = 0,
}: RevealOnScrollProps) {
    const ref = useRef<HTMLDivElement | null>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const node = ref.current;
        if (!node) return;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setVisible(true);
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.1, rootMargin: "0px 0px -24px 0px" },
        );

        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            ref={ref}
            style={{ transitionDelay: `${delayMs}ms` }}
            className={`transition-all duration-500 ease-out will-change-transform ${
                visible
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-5"
            } ${className}`}
        >
            {children}
        </div>
    );
}
