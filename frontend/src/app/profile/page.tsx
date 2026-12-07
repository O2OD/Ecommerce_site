"use client";

import { LogOut, PackageCheck, Settings, Star, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { AccountProfileCard } from "@/components/AccountProfileCard";
import { ReviewModal } from "@/components/ReviewModal";
import { api } from "@/lib/api";
import { formatPrice, ORDER_STATUS_LABELS, pickLocalized, t } from "@/lib/i18n";
import { Order, OrderStatus, ReviewEligibility } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

const STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  NEW: "bg-blue-50 text-blue-700",
  CONFIRMED: "bg-indigo-50 text-indigo-700",
  DELIVERING: "bg-amber-50 text-amber-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-red-50 text-red-600",
};

export default function ProfilePage() {
  const lang = useAppStore((s) => s.lang);
  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const logout = useAppStore((s) => s.logout);
  const setAuthModalOpen = useAppStore((s) => s.setAuthModalOpen);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [eligibilityMap, setEligibilityMap] = useState<Record<number, ReviewEligibility>>({});
  const [reviewTarget, setReviewTarget] = useState<{
    productId: number;
    title: string;
  } | null>(null);

  const loadOrders = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get<Order[]>("/orders/my");
      setOrders(res.data);

      const deliveredProductIds = Array.from(
        new Set(
          res.data
            .filter((o) => o.status === "DELIVERED")
            .flatMap((o) => o.items.map((i) => i.product_id))
        )
      );
      if (deliveredProductIds.length > 0) {
        const checks = await Promise.all(
          deliveredProductIds.map((pid) =>
            api
              .get<ReviewEligibility>(`/reviews/eligibility/${pid}`)
              .then((r) => r.data)
              .catch(() => null)
          )
        );
        const nextMap: Record<number, ReviewEligibility> = {};
        for (const item of checks) {
          if (item) nextMap[item.product_id] = item;
        }
        setEligibilityMap(nextMap);
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleCancelOrder = async (orderId: number) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: "CANCELLED" });
      await loadOrders();
    } catch {
      // ignore or handled globally
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <UserIcon className="mx-auto h-14 w-14 text-brand/40" />
        <h1 className="mt-4 text-xl font-bold text-[#1F2026]">
          {t(lang, "profile")}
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
    <div className="mx-auto max-w-5xl px-4 py-6">
      {/* User Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-xl font-extrabold text-brand">
            {user.full_name[0]}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#1F2026]">
              {user.full_name}
            </h1>
            <p className="text-xs font-medium text-[#7E818C]">
              {user.phone} • {user.role}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAccountSettings((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-[#1F2026] transition hover:border-brand hover:text-brand"
          >
            <Settings className="h-4 w-4" />
            <span>{showAccountSettings ? "Yopish" : "Ism / Parol"}</span>
          </button>
          {(user.role === "SUPERADMIN" || user.role === "SELLER") && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-hover"
            >
              Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-700 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-4 w-4" />
            <span>{t(lang, "logout")}</span>
          </button>
        </div>
      </div>

      {showAccountSettings && (
        <div className="mt-6">
          <AccountProfileCard />
        </div>
      )}

      {/* My Orders */}
      <h2 className="mt-8 text-xl font-extrabold text-[#1F2026]">
        {t(lang, "myOrders")}
      </h2>

      {loading ? (
        <div className="mt-4 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-gray-200" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-gray-100 bg-white p-12 text-center shadow-sm">
          <PackageCheck className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-sm font-semibold text-[#7E818C]">
            {t(lang, "noOrders")}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-hover"
          >
            {t(lang, "continueShopping")}
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                <div>
                  <span className="text-sm font-extrabold text-[#1F2026]">
                    #{order.id}
                  </span>
                  <span className="ml-2 text-xs text-[#7E818C]">
                    {order.city}, {order.district} •{" "}
                    {order.seller?.shop_name || order.seller?.full_name}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-xl px-3 py-1 text-xs font-bold ${
                      STATUS_BADGE_CLASSES[order.status]
                    }`}
                  >
                    {ORDER_STATUS_LABELS[lang][order.status]}
                  </span>
                  {order.status === "NEW" && (
                    <button
                      type="button"
                      onClick={() => void handleCancelOrder(order.id)}
                      className="rounded-xl border border-red-200 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      {t(lang, "cancelOrder")}
                    </button>
                  )}
                </div>
              </div>

              {/* DELIVERED prominent rate prompt */}
              {order.status === "DELIVERED" && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                  <span className="flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {t(lang, "ratePurchasePrompt")}
                  </span>
                </div>
              )}

              {/* Order Items */}
              <div className="mt-3 divide-y divide-gray-100">
                {order.items.map((item) => {
                  const title = pickLocalized(item.product_title_snapshot, lang);
                  const elig = eligibilityMap[item.product_id];
                  const canRate = order.status === "DELIVERED" && elig?.can_review;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <Link
                        href={`/products/${item.product_id}`}
                        className="font-medium text-[#1F2026] hover:text-brand"
                      >
                        {title}{" "}
                        <span className="text-xs text-[#7E818C]">
                          × {item.quantity}
                        </span>
                      </Link>

                      <div className="flex items-center gap-3">
                        <span className="font-bold text-[#1F2026]">
                          {formatPrice(item.total_price, lang)}
                        </span>

                        {canRate && (
                          <button
                            type="button"
                            onClick={() =>
                              setReviewTarget({
                                productId: item.product_id,
                                title,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-hover"
                          >
                            <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                            <span>{t(lang, "ratePurchase")}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex justify-end border-t border-gray-100 pt-3 text-base font-extrabold text-[#1F2026]">
                {t(lang, "totalPrice")} {formatPrice(order.total_amount, lang)}
              </div>
            </div>
          ))}
        </div>
      )}

      <ReviewModal
        open={reviewTarget !== null}
        productId={reviewTarget?.productId ?? 0}
        productTitle={reviewTarget?.title ?? ""}
        onClose={() => setReviewTarget(null)}
        onSuccess={() => void loadOrders()}
      />
    </div>
  );
}
