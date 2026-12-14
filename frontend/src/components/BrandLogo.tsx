"use client";

import { resolveMediaUrl } from "@/lib/api";

interface BrandLogoProps {
  logoUrl?: string | null;
  brandName: string;
  size?: "sm" | "md";
}

export function BrandLogo({
  logoUrl,
  brandName,
  size = "md",
}: BrandLogoProps) {
  const resolved = resolveMediaUrl(logoUrl);
  const dimClass = size === "sm" ? "h-8 w-8" : "h-10 w-10";

  if (resolved) {
    return (
      <img
        src={resolved}
        alt={brandName}
        className={`${dimClass} shrink-0 rounded-xl border border-gray-200 object-cover shadow-sm`}
      />
    );
  }

  return (
    <div
      className={`${dimClass} flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#115E59] p-1.5 shadow-sm ring-1 ring-black/5`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className="h-full w-full">
        <circle cx="32" cy="32" r="24" fill="#134E4A" fillOpacity="0.65" />
        <circle cx="25" cy="27" r="8.5" fill="#FAF8F5" />
        <circle cx="39" cy="26" r="7.5" fill="#FDE68A" />
        <circle cx="32" cy="39" r="8.5" fill="#FFFFFF" />
        <path
          d="M17 45c4.5 4.2 9.5 6.2 15 6.2s10.5-2 15-6.2"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
