"use client";

import { Edit3, Plus, Power, Store, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import { User } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function AdminSellersTab() {
  const addToast = useAppStore((s) => s.addToast);
  const [sellers, setSellers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSeller, setEditingSeller] = useState<User | null>(null);

  const [phone, setPhone] = useState("+998");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [shopName, setShopName] = useState("");
  const [descUz, setDescUz] = useState("");
  const [descRu, setDescRu] = useState("");
  const [descEn, setDescEn] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    phone: string;
    password: string;
    shopName: string;
  } | null>(null);

  const loadSellers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<User[]>("/auth/sellers");
      setSellers(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSellers();
  }, [loadSellers]);

  const openCreate = () => {
    setEditingSeller(null);
    setPhone("+998");
    setPassword("");
    setFullName("");
    setShopName("");
    setDescUz("");
    setDescRu("");
    setDescEn("");
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (seller: User) => {
    setEditingSeller(seller);
    setPhone(seller.phone);
    setPassword("");
    setFullName(seller.full_name);
    setShopName(seller.shop_name || "");
    setDescUz(seller.shop_description?.uz || "");
    setDescRu(seller.shop_description?.ru || "");
    setDescEn(seller.shop_description?.en || "");
    setError(null);
    setModalOpen(true);
  };

  const handleToggleActive = async (seller: User) => {
    await api.patch(`/auth/sellers/${seller.id}`, {
      is_active: !seller.is_active,
    });
    addToast({
      title: "Seller Updated",
      message: `${seller.shop_name || seller.full_name} is now ${
        !seller.is_active ? "Active" : "Inactive"
      }`,
    });
    await loadSellers();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const hasDesc = descUz.trim() || descRu.trim() || descEn.trim();
      const shopDescription = hasDesc
        ? {
            uz: descUz.trim() || shopName.trim(),
            ru: descRu.trim() || shopName.trim(),
            en: descEn.trim() || shopName.trim(),
          }
        : null;

      if (editingSeller) {
        const payload: Record<string, unknown> = {
          phone: phone.trim(),
          full_name: fullName.trim(),
          shop_name: shopName.trim(),
          shop_description: shopDescription,
        };
        if (password.trim()) payload.password = password.trim();
        await api.patch(`/auth/sellers/${editingSeller.id}`, payload);
        addToast({ title: "Sotuvchi yangilandi", message: shopName });
      } else {
        await api.post("/auth/sellers", {
          phone,
          password,
          full_name: fullName.trim(),
          shop_name: shopName.trim(),
          shop_description: shopDescription,
        });
        setCreatedCredentials({
          phone,
          password,
          shopName: shopName.trim(),
        });
        addToast({ title: "Sotuvchi yaratildi", message: `${shopName} (${phone})` });
      }
      setModalOpen(false);
      await loadSellers();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string | Array<{ msg: string }> } } };
      const detail = maybeErr.response?.data?.detail;
      setError(Array.isArray(detail) ? detail[0]?.msg : detail || "Failed to save seller");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2026]">
            Sotuvchilar boshqaruvi
          </h2>
          <p className="text-xs text-[#7E818C]">
            Yangi sotuvchiga telefon (+998...) va parol yarating yoki mavjudlarini boshqaring.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Sotuvchi qo&apos;shish</span>
        </button>
      </div>

      {createdCredentials && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <div>
            <p className="font-bold">
              Yangi sotuvchi tayyor ({createdCredentials.shopName})!
            </p>
            <p className="mt-0.5 font-mono">
              Telefon: <strong>{createdCredentials.phone}</strong> • Parol:{" "}
              <strong>{createdCredentials.password}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreatedCredentials(null)}
            className="rounded-lg bg-white px-3 py-1 font-bold text-emerald-700 shadow-sm hover:bg-emerald-100"
          >
            Yopish
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-subtle text-[11px] uppercase text-[#7E818C]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Shop</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    Loading sellers...
                  </td>
                </tr>
              ) : sellers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    No sellers created yet
                  </td>
                </tr>
              ) : (
                sellers.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-3 font-semibold text-[#7E818C]">
                      #{s.id}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-brand" />
                        <span className="font-bold text-[#1F2026]">
                          {s.shop_name || "—"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#1F2026]">
                      {s.full_name}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#4D5059]">
                      {s.phone}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          s.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-600"
                        }`}
                      >
                        {s.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 font-semibold text-gray-700 hover:bg-gray-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(s)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                            s.is_active
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {s.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 rounded-full p-2 text-gray-400 hover:bg-gray-100"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-extrabold text-[#1F2026]">
              {editingSeller ? "Sotuvchini tahrirlash" : "Yangi sotuvchi yaratish"}
            </h3>

            {error && (
              <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700">
                  Kirish telefoni (+998...)
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998XXXXXXXXX"
                  className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700">
                  {editingSeller ? "Yangi parol (o'zgartirmasangiz bo'sh qoldiring)" : "Parol"}
                </label>
                <input
                  type="password"
                  required={!editingSeller}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Owner Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Shop Name
                  </label>
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-2xl bg-surface-subtle p-3">
                <p className="text-[11px] font-bold uppercase text-[#7E818C]">
                  Shop Description (Optional)
                </p>
                <input
                  type="text"
                  placeholder="O'zbekcha (UZ)"
                  value={descUz}
                  onChange={(e) => setDescUz(e.target.value)}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                />
                <input
                  type="text"
                  placeholder="Русский (RU)"
                  value={descRu}
                  onChange={(e) => setDescRu(e.target.value)}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                />
                <input
                  type="text"
                  placeholder="English (EN)"
                  value={descEn}
                  onChange={(e) => setDescEn(e.target.value)}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="h-11 w-full rounded-xl bg-brand text-sm font-bold text-white transition hover:bg-brand-hover disabled:opacity-60"
              >
                {saving ? "Saving..." : editingSeller ? "Save Changes" : "Create Seller"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
