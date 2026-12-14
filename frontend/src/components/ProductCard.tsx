"use client";

import { Heart, Minus, Plus, ShoppingBag, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { formatPrice, pickLocalized, t } from "@/lib/i18n";
import { Product } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

import { ProductImage } from "./ProductImage";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const lang = useAppStore((s) => s.lang);
  const wishlistIds = useAppStore((s) => s.wishlistIds);
  const cart = useAppStore((s) => s.cart);
  const addToCart = useAppStore((s) => s.addToCart);
  const updateCartQty = useAppStore((s) => s.updateCartQty);
  const toggleWishlist = useAppStore((s) => s.toggleWishlist);
  const addToast = useAppStore((s) => s.addToast);

  const [busy, setBusy] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const cartItem = cart?.items.find((i) => i.product_id === product.id);
  const title = pickLocalized(product.title, lang);

  const priceNum = parseFloat(product.price);
  const oldPriceNum = product.old_price ? parseFloat(product.old_price) : null;
  const discountPct =
    oldPriceNum && oldPriceNum > priceNum
      ? Math.round(((oldPriceNum - priceNum) / oldPriceNum) * 100)
      : null;

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy || product.stock <= 0) return;
    setBusy(true);
    try {
      await addToCart(product.id, 1);
    } catch {
      addToast({ title: t(lang, "actionError"), message: t(lang, "actionFailed") });
    } finally {
      setBusy(false);
    }
  };

  const handleQty = async (e: React.MouseEvent, nextQty: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      await updateCartQty(product.id, nextQty);
    } catch {
      addToast({ title: t(lang, "actionError"), message: t(lang, "actionFailed") });
    } finally {
      setBusy(false);
    }
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      await toggleWishlist(product.id);
    } catch {
      addToast({ title: t(lang, "actionError"), message: t(lang, "actionFailed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      {/* Image Container */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-muted">
        <Link href={`/products/${product.id}`} className="block h-full w-full">
          <ProductImage src={product.images?.[0]} alt={title} />
        </Link>

        {/* Discount badge */}
        {discountPct && (
          <span className="absolute left-2.5 top-2.5 rounded-lg bg-[#FF3B30] px-2 py-0.5 text-xs font-bold text-white shadow-sm">
            -{discountPct}%
          </span>
        )}

        {/* Wishlist toggle */}
        <button
          type="button"
          onClick={handleWishlist}
          disabled={busy}
          aria-pressed={isWishlisted}
          aria-label={t(lang, "favorites")}
          className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-600 shadow-sm backdrop-blur transition hover:scale-110 hover:text-brand disabled:cursor-wait disabled:opacity-60"
        >
          <Heart
            className={`h-4 w-4 ${isWishlisted ? "fill-brand text-brand" : ""}`}
          />
        </button>

        {/* Out of stock overlay */}
        {product.stock <= 0 && (
          <div className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs font-medium text-white">
            {t(lang, "outOfStock")}
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3">
        <div>
          <Link href={`/products/${product.id}`} className="block hover:text-brand">
            <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug text-[#1F2026] group-hover:text-brand">
              {title}
            </h3>
          </Link>

          {/* Rating & Social Proof */}
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-xs text-[#7E818C]">
            <div className="flex items-center gap-1">
              {product.reviews_count > 0 ? (
                <>
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-semibold text-[#1F2026]">
                    {product.rating_avg.toFixed(1)}
                  </span>
                  <span>
                    ({product.reviews_count})
                  </span>
                </>
              ) : (
                <span>{t(lang, "noRating")}</span>
              )}
            </div>
            {product.sold_count > 0 && (
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                {product.sold_count} ta sotilgan
              </span>
            )}
          </div>
        </div>

        {/* Price & Cart Button */}
        <div className="mt-3">
          <div className="flex flex-col">
            {oldPriceNum && oldPriceNum > priceNum ? (
              <span className="text-xs text-[#8B8E99] line-through">
                {formatPrice(oldPriceNum, lang)}
              </span>
            ) : (
              <span className="h-4" />
            )}
            <span className="text-base font-bold text-[#1F2026]">
              {formatPrice(priceNum, lang)}
            </span>
          </div>

          <div className="mt-2.5">
            {cartItem ? (
              <div className="flex h-9 items-center justify-between rounded-xl border border-brand/30 bg-brand-soft px-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => handleQty(e, cartItem.quantity - 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-brand transition hover:bg-white"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-sm font-bold text-brand">
                  {cartItem.quantity}
                </span>
                <button
                  type="button"
                  disabled={busy || cartItem.quantity >= product.stock}
                  onClick={(e) => handleQty(e, cartItem.quantity + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-brand transition hover:bg-white disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy || product.stock <= 0}
                onClick={handleAdd}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-brand text-xs font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>
                  {product.stock > 0 ? t(lang, "addToCart") : t(lang, "outOfStock")}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
