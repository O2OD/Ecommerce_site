"use client";

import { Heart, Home, MessageCircle, ShieldCheck, ShoppingBag, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { t } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const lang = useAppStore((s) => s.lang);
  const user = useAppStore((s) => s.user);
  const cart = useAppStore((s) => s.cart);
  const wishlistIds = useAppStore((s) => s.wishlistIds);
  const notifications = useAppStore((s) => s.notifications);
  const setAuthModalOpen = useAppStore((s) => s.setAuthModalOpen);

  const cartCount = cart?.total_items ?? 0;
  const unreadChatCount = notifications.filter(
    (n) => !n.is_read && n.type === "CHAT_MESSAGE"
  ).length;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-gray-200 bg-white/95 px-2 backdrop-blur md:hidden">
      <Link
        href="/"
        className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
          pathname === "/" ? "text-brand" : "text-gray-500"
        }`}
      >
        <Home className="h-5 w-5" />
        <span>{t(lang, "home")}</span>
      </Link>

      <Link
        href="/cart"
        className={`relative flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
          pathname === "/cart" ? "text-brand" : "text-gray-500"
        }`}
      >
        <ShoppingBag className="h-5 w-5" />
        {cartCount > 0 && (
          <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">
            {cartCount}
          </span>
        )}
        <span>{t(lang, "cart")}</span>
      </Link>

      <Link
        href="/wishlist"
        className={`relative flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
          pathname === "/wishlist" ? "text-brand" : "text-gray-500"
        }`}
      >
        <Heart className="h-5 w-5" />
        {wishlistIds.length > 0 && (
          <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">
            {wishlistIds.length}
          </span>
        )}
        <span>{t(lang, "favorites")}</span>
      </Link>

      {(user?.role === "SELLER" || user?.role === "SUPERADMIN") && (
        <Link
          href="/dashboard"
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
            pathname === "/dashboard" ? "text-brand" : "text-gray-500"
          }`}
        >
          <ShieldCheck className="h-5 w-5" />
          <span>Dashboard</span>
        </Link>
      )}

      <Link
        href={user && user.role !== "CUSTOMER" ? "/dashboard" : "/chat"}
        className={`relative flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
          pathname === "/chat" ? "text-brand" : "text-gray-500"
        }`}
      >
        <MessageCircle className="h-5 w-5" />
        {unreadChatCount > 0 && (
          <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0095F6] px-1 text-[9px] font-bold text-white">
            {unreadChatCount}
          </span>
        )}
        <span>Chat</span>
      </Link>

      <button
        type="button"
        onClick={() => {
          if (!user) setAuthModalOpen(true);
          else router.push("/profile");
        }}
        className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
          pathname === "/profile" ? "text-brand" : "text-gray-500"
        }`}
      >
        <UserIcon className="h-5 w-5" />
        <span>{user ? t(lang, "profile") : t(lang, "login")}</span>
      </button>
    </nav>
  );
}
