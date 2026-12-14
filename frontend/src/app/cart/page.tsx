"use client";

import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";

import { ProductImage } from "@/components/ProductImage";
import { formatPrice, pickLocalized, t } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

export default function CartPage() {
  const lang = useAppStore((s) => s.lang);
  const user = useAppStore((s) => s.user);
  const cart = useAppStore((s) => s.cart);
  const setAuthModalOpen = useAppStore((s) => s.setAuthModalOpen);
  const updateCartQty = useAppStore((s) => s.updateCartQty);
  const removeFromCart = useAppStore((s) => s.removeFromCart);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-14 w-14 text-brand/40" />
        <h1 className="mt-4 text-xl font-bold text-[#1F2026]">
          {t(lang, "yourCart")}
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

  const items = cart?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-6 md:pb-8">
      <h1 className="text-2xl font-extrabold text-[#1F2026]">
        {t(lang, "yourCart")}
      </h1>

      {items.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-gray-100 bg-white p-12 text-center shadow-sm">
          <ShoppingBag className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-sm font-semibold text-[#7E818C]">
            {t(lang, "emptyCart")}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-hover"
          >
            {t(lang, "continueShopping")}
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {items.map((item) => {
              const title = pickLocalized(item.product.title, lang);
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
                >
                  <Link
                    href={`/products/${item.product_id}`}
                    className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-surface-muted"
                  >
                    <ProductImage src={item.product.images?.[0]} alt={title} />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${item.product_id}`}
                      className="line-clamp-2 text-sm font-bold text-[#1F2026] hover:text-brand"
                    >
                      {title}
                    </Link>
                    {item.product.seller?.shop_name && (
                      <p className="mt-1 text-xs text-[#7E818C]">
                        {item.product.seller.shop_name}
                      </p>
                    )}
                    <p className="mt-2 text-base font-extrabold text-[#1F2026]">
                      {formatPrice(item.subtotal, lang)}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <button
                      type="button"
                      onClick={() => void removeFromCart(item.product_id)}
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-2 rounded-xl border border-gray-200 px-2 py-1">
                      <button
                        type="button"
                        onClick={() =>
                          void updateCartQty(item.product_id, item.quantity - 1)
                        }
                        className="p-1 text-gray-600 hover:text-brand"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[20px] text-center text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.product.stock}
                        onClick={() =>
                          void updateCartQty(item.product_id, item.quantity + 1)
                        }
                        className="p-1 text-gray-600 hover:text-brand disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#1F2026]">
                {t(lang, "orderSummary")}
              </h2>

              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between text-[#7E818C]">
                  <span>{t(lang, "totalItems")}</span>
                  <span className="font-semibold text-[#1F2026]">
                    {cart?.total_items ?? 0}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-100 pt-3 text-base font-extrabold text-[#1F2026]">
                  <span>{t(lang, "totalPrice")}</span>
                  <span>{formatPrice(cart?.total_amount ?? 0, lang)}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover"
              >
                <span>{t(lang, "proceedCheckout")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-30 flex items-center justify-between gap-3 border-t border-gray-200 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur md:hidden">
          <div>
            <p className="text-[11px] font-medium text-[#7E818C]">
              {cart?.total_items ?? 0} ta mahsulot
            </p>
            <p className="text-base font-extrabold text-[#18201E]">
              {formatPrice(cart?.total_amount ?? 0, lang)}
            </p>
          </div>
          <Link
            href="/checkout"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-5 text-xs font-extrabold text-white shadow-sm"
          >
            <span>{t(lang, "proceedCheckout")}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
