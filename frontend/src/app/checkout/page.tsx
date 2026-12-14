"use client";

import { CheckCircle2, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { formatPrice, t } from "@/lib/i18n";
import { Order } from "@/lib/types";
import { getActiveRegions, getRegionOption, normalizeCityName } from "@/lib/uzbekistan";
import { useAppStore } from "@/store/useAppStore";

export default function CheckoutPage() {
  const lang = useAppStore((s) => s.lang);
  const storeCity = useAppStore((s) => s.city);
  const siteSettings = useAppStore((s) => s.siteSettings);
  const user = useAppStore((s) => s.user);
  const cart = useAppStore((s) => s.cart);
  const fetchCart = useAppStore((s) => s.fetchCart);
  const setAuthModalOpen = useAppStore((s) => s.setAuthModalOpen);

  const activeRegionsCsv = siteSettings?.extra_links?.active_regions;
  const activeRegions = getActiveRegions(activeRegionsCsv);
  const initialCity = normalizeCityName(storeCity, activeRegionsCsv);
  const [city, setCity] = useState(initialCity);
  const [district, setDistrict] = useState(
    getRegionOption(initialCity, activeRegionsCsv).districts[0]
  );
  const [phone, setPhone] = useState(user?.phone || "+998");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrders, setCreatedOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    if (user?.phone) setPhone(user.phone);
  }, [user]);

  useEffect(() => {
    const matched = activeRegions.find((c) => c.name === city) || activeRegions[0];
    if (matched) {
      if (matched.name !== city) setCity(matched.name);
      if (!matched.districts.includes(district)) {
        setDistrict(matched.districts[0]);
      }
    }
  }, [city, district, activeRegions]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-bold">{t(lang, "checkoutTitle")}</h1>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="mt-4 rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white"
        >
          {t(lang, "login")}
        </button>
      </div>
    );
  }

  if (createdOrders) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14">
        <div className="rounded-3xl border border-emerald-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#1F2026]">
            {t(lang, "orderSuccessTitle")}
          </h1>
          <p className="mt-2 text-sm text-[#7E818C]">
            {t(lang, "orderSuccessDesc")}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {createdOrders.map((ord) => (
              <span
                key={ord.id}
                className="rounded-xl bg-brand-soft px-3 py-1 text-xs font-bold text-brand"
              >
                #{ord.id} — {formatPrice(ord.total_amount, lang)}
              </span>
            ))}
          </div>
          <Link
            href="/profile"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
          >
            {t(lang, "goToOrders")}
          </Link>
        </div>
      </div>
    );
  }

  const activeCityObj =
    activeRegions.find((c) => c.name === city) || activeRegions[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.post<Order[]>("/orders/checkout", {
        city,
        district,
        phone,
        comment: comment.trim() || null,
      });
      setCreatedOrders(res.data);
      await fetchCart();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string | Array<{ msg: string }> } } };
      const detail = maybeErr.response?.data?.detail;
      setError(
        Array.isArray(detail) ? detail[0]?.msg : detail || "Checkout failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="text-2xl font-extrabold text-[#1F2026]">
        {t(lang, "checkoutTitle")}
      </h1>

      <div className="mt-6 grid gap-6 md:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:col-span-7"
        >
          {error && (
            <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-700">
              <MapPin className="h-3.5 w-3.5 text-brand" />
              {t(lang, "city")}
            </label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="h-11 w-full rounded-xl border border-gray-200 px-3.5 text-sm outline-none focus:border-brand"
            >
              {activeRegions.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-gray-700">
              {t(lang, "district")}
            </label>
            {activeCityObj.districts.length <= 16 ? (
              <div className="flex flex-wrap gap-1.5">
                {activeCityObj.districts.map((d) => {
                  const selected = district === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDistrict(d)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-gray-200 bg-white text-[#18201E] hover:border-brand/40"
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            ) : (
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="h-11 w-full rounded-xl border border-gray-200 px-3.5 text-sm outline-none focus:border-brand"
              >
                {activeCityObj.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-700">
              <Phone className="h-3.5 w-3.5 text-brand" />
              {t(lang, "phone")}
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998XXXXXXXXX"
              className="h-11 w-full rounded-xl border border-gray-200 px-3.5 text-sm outline-none focus:border-brand"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-gray-700">
              {t(lang, "commentOptional")}
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-brand"
            />
          </div>

          <p className="rounded-xl bg-brand-soft/60 p-3 text-xs text-brand-dark">
            {t(lang, "checkoutNote")}
          </p>

          <div className="flex items-center justify-between rounded-xl bg-surface-subtle px-4 py-3 text-sm font-extrabold text-[#18201E] md:hidden">
            <span>{t(lang, "totalPrice")}</span>
            <span className="text-brand">{formatPrice(cart?.total_amount ?? 0, lang)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting || (cart?.items.length ?? 0) === 0}
            className="h-12 w-full rounded-2xl bg-brand text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-50"
          >
            {submitting ? "..." : t(lang, "placeOrder")}
          </button>
        </form>

        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm md:col-span-5">
          <h2 className="text-base font-extrabold text-[#1F2026]">
            {t(lang, "orderSummary")}
          </h2>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-[#7E818C]">
              <span>{t(lang, "totalItems")}</span>
              <span className="font-bold text-[#1F2026]">
                {cart?.total_items ?? 0}
              </span>
            </div>
            <div className="flex justify-between border-t border-gray-100 pt-3 text-lg font-extrabold text-[#1F2026]">
              <span>{t(lang, "totalPrice")}</span>
              <span>{formatPrice(cart?.total_amount ?? 0, lang)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
