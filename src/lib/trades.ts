export const STANDARD_TRADES = [
    "Plumber",
    "Electrician",
    "Builder",
    "Carpenter",
    "Roofer",
    "Tiler",
    "Painter",
    "Cabinet Installer",
    "Paver",
    "General Handyman",
] as const;

export const SMALL_JOB_CATEGORIES = [
    "Fix a Door or Lock",
    "Unblock a Drain or Toilet",
    "Leaking Tap or Minor Pipe",
    "Plug, Switch or Light Fix",
    "TV, Shelf or Rail Mounting",
    "Cabinet Hinge or Furniture Fix",
    "Gate Track or Fence Quick Fix",
    "Gutter or Minor Roof Seal",
] as const;

export const ALL_TRADES = [
    ...STANDARD_TRADES,
    ...SMALL_JOB_CATEGORIES,
] as const;

export const ALLOWED_TRADES = new Set<string>(ALL_TRADES);
export const SMALL_JOB_SET = new Set<string>(SMALL_JOB_CATEGORIES);

export function isSmallJobTrade(trade: string): boolean {
    return SMALL_JOB_SET.has(trade);
}
