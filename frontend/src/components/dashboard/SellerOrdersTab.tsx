"use client";

import { BellRing, MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import { formatPrice, ORDER_STATUS_LABELS, pickLocalized } from "@/lib/i18n";
import { Order, OrderStatus } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

const STATUS_BADGE: Record<OrderStatus, string> = {
  NEW: "bg-blue-50 text-blue-700",
  CONFIRMED: "bg-indigo-50 text-indigo-700",
  DELIVERING: "bg-amber-50 text-amber-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-red-50 text-red-600",
};

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  NEW: "CONFIRMED",
  CONFIRMED: "DELIVERING",
  DELIVERING: "DELIVERED",
};

const FILTER_OPTIONS = [
  { value: "ALL", label: "Barchasi" },
  { value: "NEW", label: "Yangi" },
  { value: "CONFIRMED", label: "Tasdiqlandi" },
  { value: "DELIVERING", label: "Yo'lda" },
  { value: "DELIVERED", label: "Yetkazildi" },
  { value: "CANCELLED", label: "Bekor qilindi" },
] as const;

interface SellerOrdersTabProps {
  onOpenChat?: () => void;
}

export function SellerOrdersTab({ onOpenChat }: SellerOrdersTabProps) {
  const lang = useAppStore((s) => s.lang);
  const addToast = useAppStore((s) => s.addToast);

  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = filter !== "ALL" ? { status: filter } : undefined;
      const res = await api.get<Order[]>("/orders/seller", { params });
      setOrders(res.data);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleStatusUpdate = async (orderId: number, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      addToast({
        title: `Order #${orderId} → ${nextStatus}`,
        message:
          nextStatus === "DELIVERED"
            ? "Buyer automatically notified to rate their purchase!"
            : "Order status updated.",
      });
      await loadOrders();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string } } };
      addToast({
        title: "Order Update Failed",
        message: maybeErr.response?.data?.detail || "Could not update order status",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2026]">
            Kiruvchi buyurtmalar
          </h2>
          <p className="text-xs text-[#7E818C]">
            Mijozga qo&apos;ng&apos;iroq qilib manzilni tasdiqlang, so&apos;ng buyurtma holatini yangilang.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                filter === opt.value
                  ? "bg-brand text-white"
                  : "border border-gray-200 bg-white text-gray-700 hover:border-brand/40"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* DELIVERED Review Unlock Reminder Banner */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
        <BellRing className="h-4 w-4 shrink-0 text-amber-600" />
        <span>
          <strong>Eslatma:</strong> <strong>DELIVERED</strong> bosilganda mijozga avtomatik bildirishnoma boradi va xaridor mahsulotga sharh/baho qoldira oladi.
        </span>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center text-sm text-gray-400">
          Bu holatda hozircha buyurtmalar yo&apos;q.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const nextStatus = NEXT_STATUS[order.status];
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-[#1F2026]">
                        Order #{order.id}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                          STATUS_BADGE[order.status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[lang][order.status]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#4D5059]">
                      <span className="font-semibold text-[#1F2026]">
                        {order.customer?.full_name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-brand" />
                        {order.city}, {order.district}
                      </span>
                      <a
                        href={`tel:${order.phone}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {order.phone}
                      </a>
                      {onOpenChat && (
                        <button
                          type="button"
                          onClick={onOpenChat}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-[#0095F6] hover:bg-blue-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Chat</span>
                        </button>
                      )}
                    </div>

                    {order.comment && (
                      <p className="rounded-lg bg-surface-subtle px-3 py-1.5 text-xs text-gray-600">
                        💬 {order.comment}
                      </p>
                    )}
                  </div>

                  {/* Status Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    {nextStatus && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => void handleStatusUpdate(order.id, nextStatus)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition disabled:opacity-50 ${
                          nextStatus === "DELIVERED"
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-brand hover:bg-brand-hover"
                        }`}
                      >
                        <Truck className="h-3.5 w-3.5" />
                        <span>{ORDER_STATUS_LABELS[lang][nextStatus]}</span>
                      </button>
                    )}

                    {order.status !== "DELIVERED" && order.status !== "CANCELLED" && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => void handleStatusUpdate(order.id, "CANCELLED")}
                        className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Bekor qilish
                      </button>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="mt-3 space-y-1.5 text-xs">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span className="text-[#4D5059]">
                        {pickLocalized(item.product_title_snapshot, lang)} ×{" "}
                        <strong>{item.quantity}</strong>
                      </span>
                      <span className="font-bold text-[#1F2026]">
                        {formatPrice(item.total_price, lang)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-gray-100 pt-2 text-sm font-extrabold text-[#1F2026]">
                    <span>Jami:</span>
                    <span>{formatPrice(order.total_amount, lang)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
