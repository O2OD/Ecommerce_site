"use client";

import {
  Bell,
  ChevronRight,
  Globe,
  Heart,
  LayoutGrid,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  User as UserIcon,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { BrandLockup } from "@/components/BrandLogo";
import { ProductImage } from "@/components/ProductImage";
import { api } from "@/lib/api";
import { formatPrice, pickLocalized, t } from "@/lib/i18n";
import { Lang, PaginatedResponse, Product } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const lang = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  const user = useAppStore((s) => s.user);
  const categories = useAppStore((s) => s.categories);
  const siteSettings = useAppStore((s) => s.siteSettings);
  const cart = useAppStore((s) => s.cart);
  const wishlistIds = useAppStore((s) => s.wishlistIds);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const setAuthModalOpen = useAppStore((s) => s.setAuthModalOpen);
  const setChatOpen = useAppStore((s) => s.setChatOpen);
  const setActiveChatRoomId = useAppStore((s) => s.setActiveChatRoomId);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [mobileCatalogOpen, setMobileCatalogOpen] = useState(false);
  const [hoveredCatId, setHoveredCatId] = useState<number | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);

  const catalogRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);

  const brandName =
    siteSettings?.extra_links?.brand_name?.trim() || t(lang, "brandName");

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const unreadChatCount = notifications.filter(
    (n) => !n.is_read && n.type === "CHAT_MESSAGE"
  ).length;
  const cartCount = cart?.total_items ?? 0;

  useEffect(() => {
    if (categories.length > 0 && hoveredCatId === null) {
      setHoveredCatId(categories[0].id);
    }
  }, [categories, hoveredCatId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (catalogRef.current && !catalogRef.current.contains(target)) {
        setCatalogOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const prevSearchQueryRef = useRef(searchQuery);
  useEffect(() => {
    if (prevSearchQueryRef.current !== searchQuery && searchQuery === "") {
      setSearchTerm("");
    }
    prevSearchQueryRef.current = searchQuery;
  }, [searchQuery]);

  useEffect(() => {
    const q = searchTerm.trim();
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => {
      if (pathname === "/") {
        setSearchQuery(q);
      }
      if (!q) {
        setSearchResults([]);
        setSearching(false);
        setSearchError(false);
        return;
      }
      setSearching(true);
      setSearchError(false);
      void api
        .get<PaginatedResponse<Product>>("/products", {
          params: { search: q, page: 1, page_size: 6 },
          signal: controller.signal,
        })
        .then((res) => {
          if (active) setSearchResults(res.data.items);
        })
        .catch(() => {
          if (active && !controller.signal.aborted) {
            setSearchResults([]);
            setSearchError(true);
          }
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 200);

    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchTerm, pathname, setSearchQuery]);

  const activeParentCategory =
    categories.find((c) => c.id === hoveredCatId) || categories[0];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchDropdownOpen(false);
    setSearchQuery(q);
    if (pathname !== "/") {
      router.push(q ? `/?search=${encodeURIComponent(q)}` : "/");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur">
      {/* Top Utility Bar */}
      <div className="border-b border-gray-100 bg-[#F4F5F5] text-xs text-[#4D5059]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-1.5">
          {/* Store contact / order note */}
          <div className="flex min-w-0 items-center gap-2">
            {siteSettings?.support_phone ? (
              <a
                href={`tel:${siteSettings.support_phone}`}
                className="flex items-center gap-1.5 font-semibold text-[#18201E] hover:text-brand"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-brand" />
                <span className="truncate">{siteSettings.support_phone}</span>
              </a>
            ) : (
              <span className="hidden truncate text-[11px] font-medium text-[#4D5059] sm:inline">
                Buyurtma va savollar uchun chat va aloqa
              </span>
            )}
          </div>

          {/* Social Links & Language Switcher */}
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-3 md:flex">
              <span className="text-[#7E818C]">{t(lang, "followUs")}</span>
              {siteSettings?.telegram_url && (
                <a
                  href={siteSettings.telegram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium hover:text-brand"
                >
                  Telegram
                </a>
              )}
              {siteSettings?.instagram_url && (
                <a
                  href={siteSettings.instagram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium hover:text-brand"
                >
                  Instagram
                </a>
              )}
              {siteSettings?.youtube_url && (
                <a
                  href={siteSettings.youtube_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium hover:text-brand"
                >
                  YouTube
                </a>
              )}
            </div>

            {/* Language Switcher */}
            <div className="flex items-center gap-1 rounded-lg bg-white p-0.5 shadow-sm">
              <Globe className="ml-1.5 h-3.5 w-3.5 text-brand" />
              {
                [
                  { code: "uz", label: "O'zbekcha", shortLabel: "UZ" },
                  { code: "ru", label: "Русский", shortLabel: "RU" },
                  { code: "en", label: "English", shortLabel: "EN" },
                ].map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLang(item.code as Lang)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                      lang === item.code
                        ? "bg-brand text-white"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                ))
              }
            </div>
          </div>
        </div>
      </div>

      {/* Main Header Bar */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:flex-nowrap sm:py-3 md:gap-4">
        {/* Brand Logo */}
        <Link
          href="/"
          onClick={() => {
            setSearchTerm("");
            setSearchQuery("");
            setSearchDropdownOpen(false);
            setMobileCatalogOpen(false);
          }}
          className="flex shrink-0 items-center"
        >
          <BrandLockup
            logoUrl={siteSettings?.extra_links?.logo_url}
            brandName={brandName}
            size="sm"
          />
        </Link>

        {/* Mobile Quick Katalog Trigger */}
        {categories.length > 0 && (
          <button
            type="button"
            onClick={() => setMobileCatalogOpen((v) => !v)}
            aria-expanded={mobileCatalogOpen}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-soft px-3 text-xs font-bold text-brand transition hover:bg-brand hover:text-white md:hidden"
          >
            {mobileCatalogOpen ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <LayoutGrid className="h-3.5 w-3.5" />
            )}
            <span>{t(lang, "catalog")}</span>
          </button>
        )}

        {/* Mega-Menu Katalog Button */}
        <div
          className="relative hidden md:block"
          ref={catalogRef}
          onMouseEnter={() => setCatalogOpen(true)}
          onMouseLeave={() => setCatalogOpen(false)}
        >
          <button
            type="button"
            onClick={() => setCatalogOpen((v) => !v)}
            className="flex h-10 items-center gap-2 rounded-xl bg-brand-soft px-4 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white"
          >
            {catalogOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <LayoutGrid className="h-4 w-4" />
            )}
            <span>{t(lang, "catalog")}</span>
          </button>

          {catalogOpen && (
            <div className="absolute left-0 top-11 z-50 flex w-[680px] overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-2xl">
              {/* Left parent categories */}
              <div className="w-64 border-r border-gray-100 bg-[#F8F9FA] p-3">
                <Link
                  href="/"
                  onClick={() => setCatalogOpen(false)}
                  className="mb-1 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#1F2026] hover:bg-white hover:text-brand"
                >
                  <span>{t(lang, "allCategories")}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onMouseEnter={() => setHoveredCatId(cat.id)}
                    onClick={() => {
                      setCatalogOpen(false);
                      router.push(`/?category_id=${cat.id}`);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                      activeParentCategory?.id === cat.id
                        ? "bg-white text-brand shadow-sm"
                        : "text-[#1F2026] hover:bg-white/70"
                    }`}
                  >
                    <span>{pickLocalized(cat.name, lang)}</span>
                    <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                  </button>
                ))}
              </div>

              {/* Right sub-categories grid */}
              <div className="flex-1 p-5">
                {activeParentCategory ? (
                  <>
                    <Link
                      href={`/?category_id=${activeParentCategory.id}`}
                      onClick={() => setCatalogOpen(false)}
                      className="text-base font-bold text-[#1F2026] hover:text-brand"
                    >
                      {pickLocalized(activeParentCategory.name, lang)}
                    </Link>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {activeParentCategory.children.length > 0 ? (
                        activeParentCategory.children.map((sub) => (
                          <Link
                            key={sub.id}
                            href={`/?category_id=${sub.id}`}
                            onClick={() => setCatalogOpen(false)}
                            className="rounded-xl border border-gray-100 bg-surface-subtle p-3 text-xs font-semibold text-[#1F2026] transition hover:border-brand/30 hover:bg-brand-soft hover:text-brand"
                          >
                            {pickLocalized(sub.name, lang)}
                          </Link>
                        ))
                      ) : (
                        <Link
                          href={`/?category_id=${activeParentCategory.id}`}
                          onClick={() => setCatalogOpen(false)}
                          className="rounded-xl border border-gray-100 bg-surface-subtle p-3 text-xs font-semibold text-brand"
                        >
                          {pickLocalized(activeParentCategory.name, lang)} →
                        </Link>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Smart Live Search Bar */}
        <div ref={searchRef} className="relative order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="text"
              value={searchTerm}
              onFocus={() => {
                if (searchTerm.trim()) setSearchDropdownOpen(true);
              }}
              onChange={(e) => {
                const val = e.target.value;
                setSearchTerm(val);
                setSearchDropdownOpen(Boolean(val.trim()));
              }}
              placeholder={t(lang, "searchPlaceholder")}
              className="h-10 w-full rounded-xl border border-gray-200 bg-surface-subtle pl-4 pr-20 text-sm text-[#1F2026] outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchTerm("");
                  setSearchQuery("");
                  setSearchResults([]);
                  setSearchDropdownOpen(false);
                  if (pathname === "/") {
                    router.replace("/", { scroll: false });
                  }
                }}
                className="absolute right-11 top-1 flex h-8 w-7 items-center justify-center rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-1 top-1 flex h-8 w-9 items-center justify-center rounded-lg bg-brand-soft text-brand transition hover:bg-brand hover:text-white"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {searchDropdownOpen && searchTerm.trim() && (
            <div className="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl">
              {searching ? (
                <div className="p-4 text-center text-xs text-[#7E818C]">
                  Qidirilmoqda...
                </div>
              ) : searchError ? (
                <div className="p-4 text-center text-xs text-[#7E818C]">
                  {t(lang, "actionFailed")}
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#7E818C]">
                  {t(lang, "noProductsFound")}
                </div>
              ) : (
                <div className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
                  {searchResults.map((item) => (
                    <Link
                      key={item.id}
                      href={`/products/${item.id}`}
                      onClick={() => setSearchDropdownOpen(false)}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition hover:bg-surface-subtle"
                    >
                      <div className="h-11 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                        <ProductImage
                          src={item.images?.[0]}
                          alt={pickLocalized(item.title, lang)}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#1F2026]">
                          {pickLocalized(item.title, lang)}
                        </p>
                        <p className="mt-0.5 text-xs font-extrabold text-brand">
                          {formatPrice(item.price, lang)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Direct Messages / Instagram-style DM Button */}
          <button
            type="button"
            onClick={() => {
              if (!user) {
                setAuthModalOpen(true);
                return;
              }
              if (user.role !== "CUSTOMER") {
                router.push("/dashboard");
              } else {
                router.push("/chat");
              }
            }}
            aria-label={t(lang, "myChats")}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#18201E] transition hover:bg-gray-100"
          >
            <MessageCircle className="h-5 w-5" />
            {unreadChatCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0095F6] px-1 text-[10px] font-extrabold text-white">
                {unreadChatCount}
              </span>
            )}
          </button>

          {/* Notifications Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  setAuthModalOpen(true);
                  return;
                }
                setNotifOpen((v) => !v);
              }}
              aria-label={t(lang, "notifications")}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#1F2026] transition hover:bg-gray-100"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                  <span className="text-sm font-bold text-[#1F2026]">
                    {t(lang, "notifications")}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      className="text-[11px] font-semibold text-brand hover:underline"
                    >
                      {t(lang, "markAllRead")}
                    </button>
                  )}
                </div>

                <div className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-xs text-gray-500">
                      {t(lang, "noNotifications")}
                    </p>
                  ) : (
                    notifications.slice(0, 15).map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => {
                          if (!notif.is_read) void markNotificationRead(notif.id);
                          setNotifOpen(false);
                          if (notif.type === "ORDER_DELIVERED") {
                            router.push("/profile");
                          } else if (
                            notif.type === "NEW_ORDER" &&
                            user &&
                            user.role !== "CUSTOMER"
                          ) {
                            router.push("/dashboard");
                          } else if (notif.type === "CHAT_MESSAGE") {
                            const roomId = Number(notif.data?.room_id);
                            if (user && user.role !== "CUSTOMER") {
                              router.push("/dashboard");
                            } else if (roomId) {
                              setActiveChatRoomId(roomId);
                              setChatOpen(true);
                            }
                          }
                        }}
                        className={`cursor-pointer p-3.5 transition hover:bg-gray-50 ${
                          !notif.is_read ? "bg-brand-soft/40" : ""
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {notif.type === "ORDER_DELIVERED" && (
                            <Star className="mt-0.5 h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
                          )}
                          <div>
                            <p className="text-xs font-bold text-[#1F2026]">
                              {notif.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[#7E818C]">
                              {notif.message}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Dashboard link for SuperAdmin / Seller */}
          {(user?.role === "SUPERADMIN" || user?.role === "SELLER") && (
            <Link
              href="/dashboard"
              className="hidden h-10 items-center gap-1.5 rounded-xl bg-brand-soft px-3 text-xs font-bold text-brand transition hover:bg-brand hover:text-white md:flex"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
          )}

          {/* Profile / Login */}
          <button
            type="button"
            onClick={() => {
              if (!user) {
                setAuthModalOpen(true);
              } else {
                router.push("/profile");
              }
            }}
            className="hidden h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[#1F2026] transition hover:bg-gray-100 md:flex"
          >
            <UserIcon className="h-5 w-5" />
            <span className="max-w-[110px] truncate">
              {user ? user.full_name.split(" ")[0] : t(lang, "login")}
            </span>
          </button>

          {/* Wishlist */}
          <Link
            href="/wishlist"
            className="relative hidden h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#1F2026] transition hover:bg-gray-100 md:flex"
          >
            <Heart className="h-5 w-5" />
            <span className="hidden lg:inline">{t(lang, "favorites")}</span>
            {wishlistIds.length > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          {/* Cart */}
          <Link
            href="/cart"
            className="relative hidden h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#1F2026] transition hover:bg-gray-100 md:flex"
          >
            <ShoppingBag className="h-5 w-5" />
            <span className="hidden lg:inline">{t(lang, "cart")}</span>
            {cartCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile Categories Quick Drawer */}
      {mobileCatalogOpen && categories.length > 0 && (
        <div className="border-t border-gray-100 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileCatalogOpen(false);
                router.push("/");
              }}
              className="rounded-xl bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand"
            >
              {t(lang, "allCategories")}
            </button>
            {categories.flatMap((c) => [c, ...c.children]).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setMobileCatalogOpen(false);
                  router.push(`/?category_id=${cat.id}`);
                }}
                className="rounded-xl border border-gray-200 bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-[#18201E] hover:border-brand hover:text-brand"
              >
                {pickLocalized(cat.name, lang)}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
