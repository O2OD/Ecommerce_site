"use client";

import {
  CheckCircle2,
  DollarSign,
  Package,
  ShoppingCart,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { formatPrice, ORDER_STATUS_LABELS } from "@/lib/i18n";
import { Order, OrderStatus, PlatformAnalytics } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

const STATUS_BADGE: Record<OrderStatus, string> = {
  NEW: "bg-blue-50 text-blue-700",
  CONFIRMED: "bg-indigo-50 text-indigo-700",
  DELIVERING: "bg-amber-50 text-amber-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-red-50 text-red-600",
};

export function AdminAnalyticsTab() {
  const lang = useAppStore((s) => s.lang);
  const [analytics, setAnalytics] = useState<PlatformAnalytics | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.get<PlatformAnalytics>("/analytics/overview"),
      api.get<Order[]>("/orders/all"),
    ])
      .then(([aRes, oRes]) => {
        if (!active) return;
        setAnalytics(aRes.data);
        setOrders(oRes.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7E818C]">
              Umumiy tushum (bekor qilinmagan)
            </span>
            <DollarSign className="h-5 w-5 text-brand" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#1F2026]">
            {formatPrice(analytics?.total_revenue ?? 0, lang)}
          </p>
          <p className="mt-1 text-xs text-emerald-600">
            Yetkazilgan: {formatPrice(analytics?.delivered_revenue ?? 0, lang)}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7E818C]">
              Jami buyurtmalar
            </span>
            <ShoppingCart className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#1F2026]">
            {analytics?.total_orders ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#7E818C]">
            Yangi: {analytics?.new_orders ?? 0} • Yetkazildi:{" "}
            {analytics?.delivered_orders ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7E818C]">
              Faol foydalanuvchilar
            </span>
            <Users className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#1F2026]">
            {analytics?.active_users ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#7E818C]">
            Sotuvchilar: {analytics?.active_sellers ?? 0} • Xaridorlar:{" "}
            {analytics?.active_customers ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7E818C]">
              Katalog hajmi
            </span>
            <Package className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#1F2026]">
            {analytics?.total_products ?? 0} ta mahsulot
          </p>
          <p className="mt-1 text-xs text-[#7E818C]">
            {analytics?.total_categories ?? 0} ta kategoriyada
          </p>
        </div>
      </div>

      {/* Platform Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h3 className="text-base font-bold text-[#1F2026]">
            So&apos;nggi buyurtmalar
          </h3>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" />
            PostgreSQL jonli ma&apos;lumotlari
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-subtle text-[11px] uppercase text-[#7E818C]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Seller</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    No orders yet
                  </td>
                </tr>
              ) : (
                orders.slice(0, 25).map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-3 font-bold text-[#1F2026]">
                      #{ord.id}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1F2026]">
                        {ord.customer?.full_name}
                      </p>
                      <p className="text-[#7E818C]">{ord.phone}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {ord.seller?.shop_name || ord.seller?.full_name}
                    </td>
                    <td className="px-4 py-3 text-[#7E818C]">
                      {ord.city}, {ord.district}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1F2026]">
                      {formatPrice(ord.total_amount, lang)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          STATUS_BADGE[ord.status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[lang][ord.status]}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
