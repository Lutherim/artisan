const TRADE_PLACEHOLDERS: Record<string, string> = {
    Plumber: "/images/artisan_plumber_pro.jpg",
    Electrician: "/images/artisan_solar_tech.jpg",
    Carpenter: "/images/artisan_carpenter_studio.jpg",
    "Cabinet Installer": "/images/artisan_carpenter_studio.jpg",
    Tiler: "/images/artisan_tiler_stone.jpg",
    Paver: "/images/artisan_tiler_stone.jpg",
    Builder: "/images/artisan_welder_gates.jpg",
    Roofer: "/images/artisan_welder_gates.jpg",
};

export function getTradeCoverPlaceholder(trade: string): string {
    return TRADE_PLACEHOLDERS[trade] || "/images/hero_sa_craftsman.jpg";
}
