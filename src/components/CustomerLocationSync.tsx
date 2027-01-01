"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CustomerLocationSync({
    hasCityFilter,
    hasTradeFilter,
    hasSearchQuery = false,
    showAll = false,
}: {
    hasCityFilter: boolean;
    hasTradeFilter: boolean;
    hasSearchQuery?: boolean;
    showAll?: boolean;
}) {
    const router = useRouter();

    useEffect(() => {
        if (hasCityFilter || hasTradeFilter || hasSearchQuery || showAll) {
            return;
        }
        try {
            const savedCity = localStorage.getItem("skillfinder_user_city");
            if (savedCity && savedCity.trim().length > 0) {
                router.replace(
                    `/?city=${encodeURIComponent(savedCity.trim())}`,
                );
            }
        } catch {
            // Ignore storage restrictions
        }
    }, [hasCityFilter, hasTradeFilter, hasSearchQuery, showAll, router]);

    return null;
}
