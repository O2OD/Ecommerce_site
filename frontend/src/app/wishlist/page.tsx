"use client";

import { Heart } from "lucide-react";
import Link from "next/link";

import { ProductCard } from "@/components/ProductCard";
import { t } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

export default function WishlistPage() {
  const lang = useAppStore((s) => s.lang);
  const user = useAppStore((s) => s.user);
  const wishlistItems = useAppStore((s) => s.wishlistItems);
  const setAuthModalOpen = useAppStore((s) => s.setAuthModalOpen);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Heart className="mx-auto h-14 w-14 text-brand/40" />
        <h1 className="mt-4 text-xl font-bold text-[#1F2026]">
          {t(lang, "favorites")}
        </h1>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="mt-5 rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-hover"
        >
          {t(lang, "login")}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <h1 className="text-2xl font-extrabold text-[#1F2026]">
        {t(lang, "favorites")}
      </h1>

      {wishlistItems.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-gray-100 bg-white p-12 text-center shadow-sm">
          <Heart className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-sm font-semibold text-[#7E818C]">
            {t(lang, "wishlistEmpty")}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-hover"
          >
            {t(lang, "continueShopping")}
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {wishlistItems.map((item) => (
            <ProductCard key={item.id} product={item.product} />
          ))}
        </div>
      )}
    </div>
  );
}
