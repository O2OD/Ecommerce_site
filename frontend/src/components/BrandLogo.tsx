"use client";

import { resolveMediaUrl } from "@/lib/api";

/**
 * Standart sayt logotipi manzili.
 * Keyinchalik logotipni o'zgartirish uchun:
 *   1) Yangi rasmni `frontend/public/logo.png` o'rniga qo'ying (tab ikonkasi: `frontend/src/app/icon.png`),
 *   2) Yoki Admin panel -> Sayt sozlamalari -> "Rasm yuklash" orqali yuklang.
 */
export const DEFAULT_LOGO_PATH = "/logo.png";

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
  const customLogo = resolveMediaUrl(logoUrl);

  if (customLogo) {
    const dimClass = size === "sm" ? "h-8 w-8" : "h-10 w-10";
    return (
      <img
        src={customLogo}
        alt={brandName}
        className={`${dimClass} shrink-0 rounded-xl border border-gray-200 bg-white object-cover shadow-sm`}
      />
    );
  }

  const heightClass = size === "sm" ? "h-7 sm:h-8" : "h-9 sm:h-10";
  return (
    <img
      src={DEFAULT_LOGO_PATH}
      alt={brandName}
      className={`${heightClass} w-auto max-w-[155px] shrink-0 object-contain`}
    />
  );
}

interface BrandLockupProps extends BrandLogoProps {
  textClassName?: string;
}

export function BrandLockup({
  logoUrl,
  brandName,
  size = "md",
  textClassName = "text-base font-extrabold tracking-tight text-[#18201E] sm:text-xl",
}: BrandLockupProps) {
  const hasCustomLogo = Boolean(resolveMediaUrl(logoUrl));
  const isDefaultName = brandName.trim().toLowerCase() === "myqurt";

  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <BrandLogo logoUrl={logoUrl} brandName={brandName} size={size} />
      {(hasCustomLogo || !isDefaultName) && (
        <span className={`truncate ${textClassName}`}>{brandName}</span>
      )}
    </span>
  );
}
