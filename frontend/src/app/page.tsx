"use client";

import { ArrowRight, CheckCircle2, MessageCircle, ShieldCheck, Sparkles, Tag } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

import { ProductCard } from "@/components/ProductCard";
import { ProductGridSkeleton } from "@/components/ProductSkeleton";
import { api } from "@/lib/api";
import { pickLocalized, t } from "@/lib/i18n";
import { PaginatedResponse, Product } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

function HomeStorefrontContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const lang = useAppStore((s) => s.lang);
  const user = useAppStore((s) => s.user);
  const categories = useAppStore((s) => s.categories);
  const siteSettings = useAppStore((s) => s.siteSettings);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);

  const categoryIdParam = searchParams.get("category_id");
  const urlSearchParam = searchParams.get("search") || "";
  const effectiveSearch = searchQuery || urlSearchParam;

  useEffect(() => {
    if (urlSearchParam && urlSearchParam !== searchQuery) {
      setSearchQuery(urlSearchParam);
    }
  }, [urlSearchParam, searchQuery, setSearchQuery]);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc" | "rating">("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadProducts = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setLoadError(false);
    try {
      const params: Record<string, string | number | boolean> = {
        sort_by: sortBy,
        page,
        page_size: 20,
      };
      if (categoryIdParam) params.category_id = Number(categoryIdParam);
      if (effectiveSearch) params.search = effectiveSearch;
      if (inStockOnly) params.in_stock = true;

      const res = await api.get<PaginatedResponse<Product>>("/products", {
        params,
        signal,
      });
      setProducts(res.data.items);
      setTotalPages(res.data.pages);
    } catch {
      if (signal.aborted) return;
      setProducts([]);
      setTotalPages(1);
      setLoadError(true);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [categoryIdParam, effectiveSearch, sortBy, inStockOnly, page]);

  useEffect(() => {
    setPage(1);
  }, [categoryIdParam, effectiveSearch, sortBy, inStockOnly]);

  useEffect(() => {
    const controller = new AbortController();
    void loadProducts(controller.signal);
    return () => controller.abort();
  }, [loadProducts, refreshKey]);

  const flatCategories = categories.flatMap((root) => [root, ...root.children]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 sm:py-6">
      {/* Hero Banner */}
      {!effectiveSearch && !categoryIdParam && (
        <section className="relative mb-5 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#134E4A] p-4 text-white shadow-lg sm:mb-7 sm:rounded-3xl sm:p-9">
          <div className="relative z-10 grid items-center gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur sm:text-xs">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                {siteSettings?.extra_links?.hero_badge?.trim() || t(lang, "heroBadge")}
              </span>
              <h1 className="mt-2.5 text-xl font-extrabold leading-snug sm:mt-3 sm:text-4xl">
                {siteSettings?.extra_links?.hero_title?.trim() || t(lang, "heroTitle")}
              </h1>
              <p className="mt-1.5 max-w-xl text-xs text-white/85 sm:mt-2.5 sm:text-base">
                {siteSettings?.extra_links?.hero_subtitle?.trim() || t(lang, "heroSubtitle")}
              </p>
              <a
                href="#catalog-grid"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-[#134E4A] shadow-md transition hover:bg-amber-300 sm:mt-5 sm:px-5 sm:py-2.5 sm:text-sm"
              >
                <span>{t(lang, "heroCta")}</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="hidden gap-2.5 lg:col-span-4 lg:grid">
              <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3.5 backdrop-blur">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-amber-300" />
                <span className="text-xs font-semibold">Tabiiy va saralangan mahsulotlar</span>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3.5 backdrop-blur">
                <MessageCircle className="h-5 w-5 shrink-0 text-amber-300" />
                <span className="text-xs font-semibold">Sotuvchi bilan to&apos;g&apos;ridan-to&apos;g&apos;ri chat</span>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3.5 backdrop-blur">
                <ShieldCheck className="h-5 w-5 shrink-0 text-amber-300" />
                <span className="text-xs font-semibold">Tasdiqlangan xaridorlar bahosi</span>
              </div>
            </div>
          </div>
          <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 right-24 h-48 w-48 rounded-full bg-amber-300/20 blur-2xl" />
        </section>
      )}

      {/* Horizontal Category Pills */}
      {flatCategories.length > 0 && (
        <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => router.push("/")}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              !categoryIdParam
                ? "bg-brand text-white shadow-sm"
                : "border border-gray-200 bg-white text-[#1F2026] hover:border-brand/40"
            }`}
          >
            {t(lang, "allCategories")}
          </button>
          {flatCategories.map((cat) => {
            const active = Number(categoryIdParam) === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => router.push(`/?category_id=${cat.id}`)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-brand text-white shadow-sm"
                    : "border border-gray-200 bg-white text-[#1F2026] hover:border-brand/40"
                }`}
              >
                <Tag className="h-3.5 w-3.5 opacity-70" />
                {pickLocalized(cat.name, lang)}
              </button>
            );
          })}
        </div>
      )}

      {/* Filter & Sort Toolbar */}
      <div
        id="catalog-grid"
        className="mb-5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-extrabold text-[#1F2026] sm:text-xl">
            {effectiveSearch ? `"${effectiveSearch}"` : t(lang, "popularProducts")}
          </h2>
          {(categoryIdParam || effectiveSearch) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                router.push("/");
              }}
              className="rounded-lg bg-gray-200/70 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-300/70"
            >
              {t(lang, "resetFilters")}
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-[#1F2026]">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-brand"
            />
            <span>{t(lang, "inStockOnly")}</span>
          </label>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as "newest" | "price_asc" | "price_desc" | "rating"
              )
            }
            className="h-9 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-[#1F2026] outline-none focus:border-brand"
          >
            <option value="newest">{t(lang, "sortNewest")}</option>
            <option value="price_asc">{t(lang, "sortPriceAsc")}</option>
            <option value="price_desc">{t(lang, "sortPriceDesc")}</option>
            <option value="rating">{t(lang, "sortRating")}</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <ProductGridSkeleton count={10} />
      ) : loadError ? (
        <div className="rounded-3xl border border-amber-200 bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-semibold text-[#1F2026]">
            {t(lang, "catalogLoadError")}
          </p>
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            className="mt-4 rounded-xl bg-brand px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-hover"
          >
            {t(lang, "retry")}
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-300 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-[#7E818C]">
            {effectiveSearch || categoryIdParam
              ? t(lang, "noProductsFound")
              : "Hozircha mahsulotlar qo'shilmagan."}
          </p>
          {(effectiveSearch || categoryIdParam) ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                router.push("/");
              }}
              className="mt-4 rounded-xl bg-brand px-5 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              {t(lang, "resetFilters")}
            </button>
          ) : (
            (user?.role === "SUPERADMIN" || user?.role === "SELLER") && (
              <Link
                href="/dashboard"
                className="mt-4 inline-flex rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-hover"
              >
                Paneldan mahsulot qo&apos;shish
              </Link>
            )
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex justify-center gap-2">
              {Array.from({ length: totalPages }).map((_, idx) => {
                const p = idx + 1;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`h-9 w-9 rounded-xl text-xs font-bold transition ${
                      page === p
                        ? "bg-brand text-white"
                        : "border border-gray-200 bg-white text-[#1F2026] hover:border-brand"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8">
          <ProductGridSkeleton count={10} />
        </div>
      }
    >
      <HomeStorefrontContent />
    </Suspense>
  );
}
