import Link from "next/link";

export default function BrandLogo() {
    return (
        <Link href="/" className="flex items-center gap-2 group">
            <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-[#C88A3B] to-[#4A5D4E] text-white shadow-sm group-hover:scale-105 transition">
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-5 h-5"
                >
                    <path
                        fillRule="evenodd"
                        d="M12.963 2.286a.75.75 0 0 0-1.071-.136 9.742 9.742 0 0 0-3.539 6.176 7.547 7.547 0 0 1-1.705-1.715.75.75 0 0 0-1.152-.082A9 9 0 1 0 15.68 4.534a7.46 7.46 0 0 1-2.717-2.248ZM15.75 14.25a3.75 3.75 0 1 1-7.313-1.172c.628.465 1.35.81 2.133 1a5.99 5.99 0 0 1 1.925-3.546 3.75 3.75 0 0 1 3.255 3.718Z"
                        clipRule="evenodd"
                    />
                </svg>
            </span>
            <span className="font-serif text-xl font-bold tracking-tight bg-gradient-to-r from-[#C88A3B] via-[#B4652A] to-[#4A5D4E] bg-clip-text text-transparent">
                SkillFinder
            </span>
        </Link>
    );
}
