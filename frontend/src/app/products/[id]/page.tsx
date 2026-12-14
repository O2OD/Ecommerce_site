"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ProductImage } from "@/components/ProductImage";
import { ReviewModal } from "@/components/ReviewModal";
import { api } from "@/lib/api";
import { formatPrice, pickLocalized, t } from "@/lib/i18n";
import { PaginatedResponse, Product, Review, ReviewEligibility } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = Number(params.id);

  const lang = useAppStore((s) => s.lang);
  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const cart = useAppStore((s) => s.cart);
  const wishlistIds = useAppStore((s) => s.wishlistIds);
  const addToCart = useAppStore((s) => s.addToCart);
  const updateCartQty = useAppStore((s) => s.updateCartQty);
  const toggleWishlist = useAppStore((s) => s.toggleWishlist);
  const openChatWithSeller = useAppStore((s) => s.openChatWithSeller);
  const addToast = useAppStore((s) => s.addToast);

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!productId || Number.isNaN(productId)) return;
    setLoading(true);
    try {
      const [prodRes, revRes] = await Promise.all([
        api.get<Product>(`/products/${productId}`),
        api.get<PaginatedResponse<Review>>(`/reviews/product/${productId}`),
      ]);
      setProduct(prodRes.data);
      setReviews(revRes.data.items);

      const initialAttrs: Record<string, string> = {};
      for (const [k, v] of Object.entries(prodRes.data.attributes || {})) {
        initialAttrs[k] = String(v);
      }
      setSelectedAttrs(initialAttrs);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  const loadEligibility = useCallback(async () => {
    if (!accessToken || !productId) {
      setEligibility(null);
      return;
    }
    try {
      const res = await api.get<ReviewEligibility>(`/reviews/eligibility/${productId}`);
      setEligibility(res.data);
    } catch {
      setEligibility(null);
    }
  }, [accessToken, productId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    void loadEligibility();
  }, [loadEligibility]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl animate-pulse px-4 py-8">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="aspect-square rounded-3xl bg-gray-200" />
          <div className="space-y-4">
            <div className="h-8 w-3/4 rounded bg-gray-200" />
            <div className="h-5 w-1/3 rounded bg-gray-200" />
            <div className="h-24 rounded-2xl bg-gray-100" />
            <div className="h-12 w-full rounded-xl bg-gray-200" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-gray-500">
        {t(lang, "noProductsFound")}
      </div>
    );
  }

  const title = pickLocalized(product.title, lang);
  const description = pickLocalized(product.description, lang);
  const images = product.images?.length ? product.images : [];
  const activeImage = images[selectedImageIdx] ?? null;
  const cartItem = cart?.items.find((i) => i.product_id === product.id);
  const isWishlisted = wishlistIds.includes(product.id);

  const priceNum = parseFloat(product.price);
  const oldPriceNum = product.old_price ? parseFloat(product.old_price) : null;
  const discountPct =
    oldPriceNum && oldPriceNum > priceNum
      ? Math.round(((oldPriceNum - priceNum) / oldPriceNum) * 100)
      : null;

  const attributeEntries = Object.entries(product.attributes || {});

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-4 sm:py-6 md:pb-8">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#18201E] shadow-sm transition hover:text-brand"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{t(lang, "home")}</span>
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Image Gallery */}
        <div className="lg:col-span-6">
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto sm:flex-col">
                {images.map((img, idx) => (
                  <button
                    key={img + idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      idx === selectedImageIdx
                        ? "border-brand"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <ProductImage src={img} alt={title} />
                  </button>
                ))}
              </div>
            )}

            <div className="group relative aspect-square flex-1 overflow-hidden rounded-3xl border border-gray-100 bg-white">
              <ProductImage src={activeImage} alt={title} />
              {discountPct && (
                <span className="absolute left-4 top-4 rounded-xl bg-[#FF3B30] px-3 py-1 text-xs font-bold text-white shadow">
                  -{discountPct}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Product Info & Actions */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            {/* Rating & Seller */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7E818C]">
              <div className="flex items-center gap-1.5">
                {product.reviews_count > 0 ? (
                  <>
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className="font-bold text-[#1F2026]">
                      {product.rating_avg.toFixed(1)}
                    </span>
                    <span>
                      ({product.reviews_count} {t(lang, "reviews")})
                    </span>
                  </>
                ) : (
                  <span>{t(lang, "noRating")}</span>
                )}
              </div>

              {product.seller && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 font-semibold text-[#1F2026]">
                  <Store className="h-3.5 w-3.5 text-brand" />
                  <span>{product.seller.shop_name || product.seller.full_name}</span>
                </div>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-extrabold text-[#1F2026]">
              {title}
            </h1>

            {/* Live Social Proof Badges */}
            <div className="mt-4 flex flex-wrap gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                <Flame className="h-4 w-4 text-orange-500" />
                <span>
                  {t(lang, "inCartsProof", { count: product.in_carts_count })}
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>{t(lang, "soldProof", { count: product.sold_count })}</span>
              </div>
            </div>

            {/* Dynamic Attributes Selector */}
            {attributeEntries.length > 0 && (
              <div className="mt-6 border-t border-gray-100 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#7E818C]">
                  {t(lang, "attributesTitle")}
                </h3>
                <div className="mt-3 space-y-3">
                  {attributeEntries.map(([key, rawVal]) => {
                    const options = String(rawVal)
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    return (
                      <div key={key}>
                        <span className="text-xs font-semibold capitalize text-gray-500">
                          {key.replace(/_/g, " ")}:
                        </span>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {options.map((opt) => {
                            const active = selectedAttrs[key] === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setSelectedAttrs((prev) => ({ ...prev, [key]: opt }))
                                }
                                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                                  active
                                    ? "border-brand bg-brand-soft text-brand"
                                    : "border-gray-200 bg-white text-[#1F2026] hover:border-brand/40"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price & Stock */}
            <div className="mt-6 border-t border-gray-100 pt-5">
              {oldPriceNum && oldPriceNum > priceNum && (
                <p className="text-sm text-[#8B8E99] line-through">
                  {formatPrice(oldPriceNum, lang)}
                </p>
              )}
              <p className="text-3xl font-extrabold text-[#1F2026]">
                {formatPrice(priceNum, lang)}
              </p>
              <p className="mt-1 text-xs font-medium text-emerald-600">
                {product.stock > 0
                  ? t(lang, "stockAvailable", { count: product.stock })
                  : t(lang, "outOfStock")}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex flex-wrap gap-3">
              {cartItem ? (
                <>
                  <div className="flex h-12 flex-1 items-center justify-between rounded-2xl border border-brand bg-brand-soft px-4">
                    <button
                      type="button"
                      onClick={() =>
                        void updateCartQty(product.id, cartItem.quantity - 1)
                      }
                      className="rounded-xl p-1.5 text-brand hover:bg-white"
                    >
                      <Minus className="h-5 w-5" />
                    </button>
                    <span className="text-base font-extrabold text-brand">
                      {cartItem.quantity} {t(lang, "inCart")}
                    </span>
                    <button
                      type="button"
                      disabled={cartItem.quantity >= product.stock}
                      onClick={() =>
                        void updateCartQty(product.id, cartItem.quantity + 1)
                      }
                      className="rounded-xl p-1.5 text-brand hover:bg-white disabled:opacity-40"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                  <Link
                    href="/cart"
                    className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-amber-600"
                  >
                    <span>{t(lang, "cart")}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => void addToCart(product.id, 1)}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand px-6 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover disabled:bg-gray-200 disabled:text-gray-500"
                >
                  <ShoppingBag className="h-5 w-5" />
                  <span>{t(lang, "addToCart")}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition ${
                  isWishlisted
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-gray-200 bg-white text-gray-600 hover:border-brand/50"
                }`}
              >
                <Heart className={`h-5 w-5 ${isWishlisted ? "fill-brand" : ""}`} />
              </button>
            </div>

            {/* Chat with Seller */}
            {user?.id !== product.seller_id && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await openChatWithSeller(product.seller_id, product.id);
                  } catch {
                    addToast({
                      title: "Chat",
                      message: "Could not open chat room with seller",
                    });
                  }
                }}
                className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-brand/25 bg-brand-soft/60 text-sm font-bold text-brand transition hover:bg-brand-soft"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t(lang, "chatWithSeller")}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Description */}
      <section className="mt-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-[#1F2026]">
          {t(lang, "descriptionTitle")}
        </h2>
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#4D5059]">
          {description}
        </p>
      </section>

      {/* Verified Reviews Section */}
      <section className="mt-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2026]">
              {t(lang, "verifiedReviews")}
            </h2>
            <p className="mt-0.5 text-xs text-[#7E818C]">
              {product.reviews_count} {t(lang, "reviews")}
            </p>
          </div>

          {eligibility?.can_review && (
            <button
              type="button"
              onClick={() => setReviewModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-hover"
            >
              <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
              <span>{t(lang, "ratePurchase")}</span>
            </button>
          )}
        </div>

        {reviews.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-surface-subtle p-6 text-center text-sm text-[#7E818C]">
            {t(lang, "noReviewsYet")}
          </p>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-gray-100 bg-surface-subtle p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#1F2026]">
                    {rev.user?.full_name || "Customer"}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= rev.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-gray-300"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {rev.comment && (
                  <p className="mt-2 text-xs leading-relaxed text-[#4D5059]">
                    {rev.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ReviewModal
        open={reviewModalOpen}
        productId={product.id}
        productTitle={title}
        onClose={() => setReviewModalOpen(false)}
        onSuccess={() => {
          void loadDetail();
          void loadEligibility();
        }}
      />

      {/* Mobile Sticky Bottom Buy Bar */}
      <div className="fixed inset-x-0 bottom-16 z-30 flex items-center justify-between gap-3 border-t border-gray-200 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur md:hidden">
        <div className="min-w-0">
          {oldPriceNum && oldPriceNum > priceNum && (
            <p className="text-[11px] text-[#8B8E99] line-through">
              {formatPrice(oldPriceNum, lang)}
            </p>
          )}
          <p className="truncate text-base font-extrabold text-[#18201E]">
            {formatPrice(priceNum, lang)}
          </p>
        </div>

        {cartItem ? (
          <Link
            href="/cart"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-white shadow-sm"
          >
            <span>{cartItem.quantity} {t(lang, "inCart")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() => void addToCart(product.id, 1)}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-5 text-xs font-extrabold text-white shadow-sm disabled:bg-gray-200 disabled:text-gray-500"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{product.stock > 0 ? t(lang, "addToCart") : t(lang, "outOfStock")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
