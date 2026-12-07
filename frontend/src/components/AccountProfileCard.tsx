"use client";

import { KeyRound, Save, Store, User as UserIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { User } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function AccountProfileCard() {
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const addToast = useAppStore((s) => s.addToast);

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [shopName, setShopName] = useState(user?.shop_name || "");
  const [shopDescUz, setShopDescUz] = useState(user?.shop_description?.uz || "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setShopName(user.shop_name || "");
    setShopDescUz(user.shop_description?.uz || "");
  }, [user]);

  if (!user) return null;

  const isSellerOrAdmin =
    user.role === "SELLER" || user.role === "SUPERADMIN";

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavingProfile(true);
    try {
      const payload: Record<string, unknown> = {
        full_name: fullName.trim(),
      };
      if (isSellerOrAdmin) {
        if (shopName.trim()) payload.shop_name = shopName.trim();
        if (shopDescUz.trim()) {
          payload.shop_description = {
            uz: shopDescUz.trim(),
            ru: user.shop_description?.ru || shopDescUz.trim(),
            en: user.shop_description?.en || shopDescUz.trim(),
          };
        }
      }
      const res = await api.patch<User>("/auth/me", payload);
      setUser(res.data);
      addToast({
        title: "Profil yangilandi",
        message: "Ma'lumotlaringiz muvaffaqiyatli saqlandi.",
      });
    } catch (err: unknown) {
      const maybeErr = err as {
        response?: { data?: { detail?: string | Array<{ msg: string }> } };
      };
      const detail = maybeErr.response?.data?.detail;
      setError(
        Array.isArray(detail) ? detail[0]?.msg : detail || "Saqlashda xatolik"
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("Yangi parollar bir-biriga mos emas");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await api.patch<User>("/auth/me", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setUser(res.data);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      addToast({
        title: "Parol o'zgartirildi",
        message: "Keyingi kirishda yangi paroldan foydalanasiz.",
      });
    } catch (err: unknown) {
      const maybeErr = err as {
        response?: { data?: { detail?: string | Array<{ msg: string }> } };
      };
      const detail = maybeErr.response?.data?.detail;
      setError(
        Array.isArray(detail) ? detail[0]?.msg : detail || "Parolni o'zgartirib bo'lmadi"
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {error && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-600">
          {error}
        </div>
      )}

      {/* Personal & Shop Info */}
      <form
        onSubmit={handleSaveProfile}
        className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center gap-2.5">
          <UserIcon className="h-5 w-5 text-brand" />
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2026]">
              Shaxsiy ma&apos;lumotlar
            </h2>
            <p className="text-xs text-[#7E818C]">
              Telefon raqam: <span className="font-mono font-semibold">{user.phone}</span> ({user.role})
            </p>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Ism va familiya
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
          />
        </div>

        {isSellerOrAdmin && (
          <>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-gray-700">
                <Store className="h-3.5 w-3.5 text-brand" />
                Do&apos;kon nomi
              </label>
              <input
                type="text"
                minLength={2}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Masalan: Samarqand Baraka"
                className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Do&apos;kon haqida qisqa tavsif
              </label>
              <textarea
                rows={2}
                value={shopDescUz}
                onChange={(e) => setShopDescUz(e.target.value)}
                placeholder="Do'koningiz va mahsulotlaringiz haqida..."
                className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-brand"
              />
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={savingProfile}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-5 text-xs font-bold text-white transition hover:bg-brand-hover disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{savingProfile ? "Saqlanmoqda..." : "Ismni saqlash"}</span>
        </button>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-brand" />
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2026]">
              Parolni o&apos;zgartirish
            </h2>
            <p className="text-xs text-[#7E818C]">
              Xavfsizlik uchun kamida 6 belgidan iborat parol kiriting.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Joriy parol
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Yangi parol
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 6 belgi"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Yangi parol (takror)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Min 6 belgi"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPassword}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-brand bg-brand-soft px-5 text-xs font-bold text-brand transition hover:bg-brand hover:text-white disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" />
          <span>{savingPassword ? "O'zgartirilmoqda..." : "Parolni yangilash"}</span>
        </button>
      </form>
    </div>
  );
}
