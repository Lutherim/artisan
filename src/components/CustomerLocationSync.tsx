"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CustomerLocationSync({
    hasCityFilter,
    hasTradeFilter,
}: {
    hasCityFilter: boolean;
    hasTradeFilter: boolean;
}) {
    const router = useRouter();

    useEffect(() => {
        if (hasCityFilter || hasTradeFilter) return;
        try {
            const savedCity = localStorage.getItem("skillfinder_user_city");
            const savedRole = localStorage.getItem("skillfinder_user_role");
            if (savedCity && savedRole === "customer") {
                router.replace(`/?city=${encodeURIComponent(savedCity)}`);
            }
        } catch {
            // Ignore storage restrictions
        }
    }, [hasCityFilter, hasTradeFilter, router]);

    return null;
}
