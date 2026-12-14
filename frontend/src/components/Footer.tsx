"use client";

import { Phone, Send } from "lucide-react";
import Link from "next/link";

import { BrandLogo } from "@/components/BrandLogo";
import { pickLocalized, t } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

export function Footer() {
  const lang = useAppStore((s) => s.lang);
  const categories = useAppStore((s) => s.categories);
  const siteSettings = useAppStore((s) => s.siteSettings);

  const brandName =
    siteSettings?.extra_links?.brand_name?.trim() || t(lang, "brandName");
  const heroSubtitle =
    siteSettings?.extra_links?.hero_subtitle?.trim() || t(lang, "heroSubtitle");

  return (
    <footer className="mt-16 border-t border-gray-200 bg-white pb-20 md:pb-8">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 md:grid-cols-4">
        {/* Brand */}
        <div>
          <div className="flex items-center gap-2.5">
            <BrandLogo
              logoUrl={siteSettings?.extra_links?.logo_url}
              brandName={brandName}
              size="sm"
            />
            <span className="text-xl font-extrabold text-[#18201E]">
              {brandName}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#7E818C]">
            {heroSubtitle}
          </p>
        </div>

        {/* Categories */}
        <div>
          <h4 className="text-sm font-bold text-[#1F2026]">{t(lang, "catalog")}</h4>
          <ul className="mt-3 space-y-2 text-xs text-[#7E818C]">
            {categories.map((cat) => (
              <li key={cat.id}>
                <Link
                  href={`/?category_id=${cat.id}`}
                  className="hover:text-brand"
                >
                  {pickLocalized(cat.name, lang)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Account */}
        <div>
          <h4 className="text-sm font-bold text-[#1F2026]">{t(lang, "profile")}</h4>
          <ul className="mt-3 space-y-2 text-xs text-[#7E818C]">
            <li>
              <Link href="/profile" className="hover:text-brand">
                {t(lang, "myOrders")}
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="hover:text-brand">
                {t(lang, "favorites")}
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-brand">
                {t(lang, "cart")}
              </Link>
            </li>
            <li>
              <Link href="/chat" className="hover:text-brand">
                {t(lang, "myChats")}
              </Link>
            </li>
          </ul>
        </div>

        {/* Social & Support */}
        <div>
          <h4 className="text-sm font-bold text-[#1F2026]">{t(lang, "followUs")}</h4>
          <div className="mt-3 flex flex-wrap gap-2">
            {siteSettings?.telegram_url && (
              <a
                href={siteSettings.telegram_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white"
              >
                <Send className="h-3.5 w-3.5" />
                Telegram
              </a>
            )}
            {siteSettings?.instagram_url && (
              <a
                href={siteSettings.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-gray-100 px-3 py-1.5 text-xs font-semibold text-[#1F2026] hover:bg-gray-200"
              >
                Instagram
              </a>
            )}
            {siteSettings?.youtube_url && (
              <a
                href={siteSettings.youtube_url}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-gray-100 px-3 py-1.5 text-xs font-semibold text-[#1F2026] hover:bg-gray-200"
              >
                YouTube
              </a>
            )}
          </div>

          {siteSettings?.support_phone && (
            <div className="mt-4">
              <p className="text-[11px] text-[#7E818C]">{t(lang, "supportCenter")}</p>
              <a
                href={`tel:${siteSettings.support_phone}`}
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#1F2026] hover:text-brand"
              >
                <Phone className="h-3.5 w-3.5 text-brand" />
                {siteSettings.support_phone}
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-gray-100 py-4 text-center text-xs text-[#7E818C]">
        © {new Date().getFullYear()} {brandName}. {t(lang, "footerRights")}
      </div>
    </footer>
  );
}
