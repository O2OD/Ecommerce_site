"use client";

import { Edit3, FolderTree, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import { CategoryTree } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

interface FlatCategory {
  id: number;
  parent_id: number | null;
  name: { uz: string; ru: string; en: string };
  slug: string;
  icon?: string | null;
  sort_order: number;
  is_active: boolean;
}

interface AdminCategoriesTabProps {
  canManageExisting?: boolean;
}

export function AdminCategoriesTab({ canManageExisting = true }: AdminCategoriesTabProps) {
  const addToast = useAppStore((s) => s.addToast);
  const fetchPublicData = useAppStore((s) => s.fetchPublicData);

  const [categories, setCategories] = useState<FlatCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FlatCategory | null>(null);

  const [parentId, setParentId] = useState<string>("");
  const [nameUz, setNameUz] = useState("");
  const [nameRu, setNameRu] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [icon, setIcon] = useState("tag");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<FlatCategory[]>("/categories/flat", {
        params: { include_inactive: true },
      });
      setCategories(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setParentId("");
    setNameUz("");
    setNameRu("");
    setNameEn("");
    setSlug("");
    setSlugTouched(false);
    setIcon("tag");
    setSortOrder("0");
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: FlatCategory) => {
    setEditing(cat);
    setParentId(cat.parent_id ? String(cat.parent_id) : "");
    setNameUz(cat.name.uz);
    setNameRu(cat.name.ru);
    setNameEn(cat.name.en);
    setSlug(cat.slug);
    setSlugTouched(true);
    setIcon(cat.icon || "");
    setSortOrder(String(cat.sort_order));
    setIsActive(cat.is_active);
    setError(null);
    setModalOpen(true);
  };

  const handleDelete = async (cat: FlatCategory) => {
    if (!window.confirm(`Delete category "${cat.name.en}"?`)) return;
    try {
      await api.delete(`/categories/${cat.id}`);
      addToast({ title: "Category Deleted", message: cat.name.en });
      await loadCategories();
      await fetchPublicData();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string } } };
      addToast({
        title: "Cannot Delete",
        message: maybeErr.response?.data?.detail || "Category is in use by products",
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const safeUz = nameUz.trim();
      const payload = {
        parent_id: parentId ? Number(parentId) : null,
        name: {
          uz: safeUz,
          ru: nameRu.trim() || safeUz,
          en: nameEn.trim() || safeUz,
        },
        slug: slug.trim().toLowerCase(),
        icon: icon.trim() || null,
        sort_order: Number(sortOrder) || 0,
        is_active: isActive,
      };

      if (editing) {
        await api.patch<CategoryTree>(`/categories/${editing.id}`, payload);
        addToast({ title: "Category Updated", message: payload.name.en });
      } else {
        await api.post<CategoryTree>("/categories", payload);
        addToast({ title: "Category Created", message: payload.name.en });
      }
      setModalOpen(false);
      await loadCategories();
      await fetchPublicData();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string | Array<{ msg: string }> } } };
      const detail = maybeErr.response?.data?.detail;
      setError(Array.isArray(detail) ? detail[0]?.msg : detail || "Failed to save category");
    } finally {
      setSaving(false);
    }
  };

  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2026]">
            Kategoriyalar
          </h2>
          <p className="text-xs text-[#7E818C]">
            Do&apos;kon katalogi uchun asosiy va ichki kategoriyalarni boshqaring.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Kategoriya qo&apos;shish</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-subtle text-[11px] uppercase text-[#7E818C]">
              <tr>
                <th className="px-4 py-3">Hierarchy</th>
                <th className="px-4 py-3">UZ / RU / EN</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Status</th>
                {canManageExisting && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={canManageExisting ? 6 : 5} className="px-4 py-8 text-center text-gray-400">
                    Loading categories...
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-3">
                      {cat.parent_id ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                          ↳ {catMap[cat.parent_id]?.name.en || `#${cat.parent_id}`}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
                          <FolderTree className="h-3 w-3" />
                          Root
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1F2026]">{cat.name.uz}</p>
                      <p className="text-[11px] text-[#7E818C]">
                        {cat.name.ru} • {cat.name.en}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#4D5059]">
                      {cat.slug}
                    </td>
                    <td className="px-4 py-3">{cat.sort_order}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          cat.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-600"
                        }`}
                      >
                        {cat.is_active ? "Active" : "Hidden"}
                      </span>
                    </td>
                    {canManageExisting && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 font-semibold text-gray-700 hover:bg-gray-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(cat)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 font-semibold text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
              {editing ? "Edit Category" : "Create Category"}
            </h3>

            {error && (
              <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700">
                  Parent Category (Optional)
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                >
                  <option value="">None (Root Category)</option>
                  {categories
                    .filter((c) => c.id !== editing?.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name.uz} ({c.name.en})
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-2 rounded-2xl bg-surface-subtle p-3">
                <p className="text-[11px] font-bold uppercase text-[#7E818C]">
                  Multilingual Names
                </p>
                <input
                  type="text"
                  required
                  placeholder="Kategoriya nomi (UZ) *"
                  value={nameUz}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNameUz(val);
                    if (!editing && !slugTouched && !nameEn.trim()) {
                      setSlug(
                        val
                          .toLowerCase()
                          .replace(/['ʻ’`]/g, "")
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, "")
                      );
                    }
                  }}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                />
                <input
                  type="text"
                  placeholder="Название (RU) — ixtiyoriy"
                  value={nameRu}
                  onChange={(e) => setNameRu(e.target.value)}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                />
                <input
                  type="text"
                  placeholder="Name (EN) — ixtiyoriy"
                  value={nameEn}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNameEn(val);
                    if (!editing && !slugTouched) {
                      setSlug(
                        val
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, "")
                      );
                    }
                  }}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Slug (a-z, 0-9, -)
                  </label>
                  <input
                    type="text"
                    required
                    pattern="^[a-z0-9-]+$"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="electronics-audio"
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-brand"
                />
                <span>Category is active & visible in storefront</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="h-11 w-full rounded-xl bg-brand text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {saving ? "Saving..." : editing ? "Save Category" : "Create Category"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
