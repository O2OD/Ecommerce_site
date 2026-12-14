"use client";

import {
  Camera,
  ChevronDown,
  Edit3,
  ImagePlus,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { ProductImage } from "@/components/ProductImage";
import { api, resolveMediaUrl } from "@/lib/api";
import { formatPrice, pickLocalized } from "@/lib/i18n";
import { PaginatedResponse, Product } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

interface FlatCategory {
  id: number;
  name: { uz: string; ru: string; en: string };
}

interface AttrRow {
  key: string;
  value: string;
}

export function SellerProductsTab() {
  const user = useAppStore((s) => s.user);
  const lang = useAppStore((s) => s.lang);
  const addToast = useAppStore((s) => s.addToast);
  const fetchPublicData = useAppStore((s) => s.fetchPublicData);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<FlatCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickCatOpen, setQuickCatOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const [categoryId, setCategoryId] = useState<string>("");
  const [titleUz, setTitleUz] = useState("");
  const [titleRu, setTitleRu] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descUz, setDescUz] = useState("");
  const [descRu, setDescRu] = useState("");
  const [descEn, setDescEn] = useState("");
  const [price, setPrice] = useState("");
  const [oldPrice, setOldPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState<string[]>([]);
  const [attrs, setAttrs] = useState<AttrRow[]>([{ key: "", value: "" }]);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get<PaginatedResponse<Product>>("/products/my", {
          params: { page: 1, page_size: 100 },
        }),
        api.get<FlatCategory[]>("/categories/flat"),
      ]);
      setProducts(prodRes.data.items);
      setCategories(catRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleQuickCreateCategory = async () => {
    const cleaned = quickCatName.trim();
    if (!cleaned || creatingCat) return;
    setCreatingCat(true);
    setError(null);
    try {
      const slugBase =
        cleaned
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "turkum";
      const res = await api.post<FlatCategory>("/categories", {
        parent_id: null,
        name: { uz: cleaned, ru: cleaned, en: cleaned },
        slug: `${slugBase}-${Date.now().toString(36).slice(-4)}`,
        icon: "tag",
        sort_order: categories.length + 1,
        is_active: true,
      });
      await loadData();
      await fetchPublicData();
      setCategoryId(String(res.data.id));
      setQuickCatName("");
      setQuickCatOpen(false);
      addToast({ title: "Kategoriya qo'shildi", message: cleaned });
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string } } };
      setError(maybeErr.response?.data?.detail || "Kategoriya yaratib bo'lmadi");
    } finally {
      setCreatingCat(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setCategoryId(categories[0] ? String(categories[0].id) : "");
    setTitleUz("");
    setTitleRu("");
    setTitleEn("");
    setDescUz("");
    setDescRu("");
    setDescEn("");
    setPrice("");
    setOldPrice("");
    setStock("20");
    setIsActive(true);
    setImages([]);
    setAttrs([{ key: "", value: "" }]);
    setShowTranslations(false);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setCategoryId(String(p.category_id));
    setTitleUz(p.title.uz);
    setTitleRu(p.title.ru);
    setTitleEn(p.title.en);
    setDescUz(p.description.uz);
    setDescRu(p.description.ru);
    setDescEn(p.description.en);
    setPrice(String(parseFloat(p.price)));
    setOldPrice(p.old_price ? String(parseFloat(p.old_price)) : "");
    setStock(String(p.stock));
    setIsActive(p.is_active);
    setImages(p.images || []);
    const attrEntries = Object.entries(p.attributes || {}).map(([key, val]) => ({
      key,
      value: String(val),
    }));
    setAttrs(attrEntries.length > 0 ? attrEntries : [{ key: "", value: "" }]);
    setShowTranslations(
      p.title.ru !== p.title.uz ||
        p.title.en !== p.title.uz ||
        p.description.ru !== p.description.uz ||
        p.description.en !== p.description.uz
    );
    setError(null);
    setModalOpen(true);
  };

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append("files", f));
      const res = await api.post<{ urls: string[] }>(
        "/products/upload-images",
        formData
      );
      setImages((prev) => [...prev, ...res.data.urls]);
      addToast({
        title: "Rasmlar yuklandi",
        message: `${res.data.urls.length} ta rasm WebP formatda saqlandi.`,
      });
    } catch (err: unknown) {
      const maybeErr = err as {
        response?: { data?: { detail?: string } };
        message?: string;
      };
      setError(
        maybeErr.response?.data?.detail ||
          maybeErr.message ||
          "Rasmni yuklab bo'lmadi"
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (p: Product) => {
    const label = pickLocalized(p.title, lang);
    if (!window.confirm(`Delete "${label}"?`)) return;
    try {
      await api.delete(`/products/${p.id}`);
      addToast({ title: "Product Deleted", message: label });
      await loadData();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string } } };
      addToast({
        title: "Cannot Delete Product",
        message: maybeErr.response?.data?.detail || "Failed to delete product",
      });
    }
  };

  const handleToggleActive = async (p: Product) => {
    try {
      await api.patch(`/products/${p.id}`, { is_active: !p.is_active });
      addToast({
        title: p.is_active ? "Product Deactivated" : "Product Activated",
        message: pickLocalized(p.title, lang),
      });
      await loadData();
    } catch {
      addToast({ title: "Error", message: "Could not update product status" });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!categoryId) {
      setError("Avval kategoriya tanlang yoki Kategoriyalar bo'limidan yangisini yarating");
      return;
    }
    setSaving(true);
    try {
      const attributesObj: Record<string, string> = {};
      for (const row of attrs) {
        const k = row.key.trim();
        const v = row.value.trim();
        if (k && v) attributesObj[k] = v;
      }

      const safeTitleUz = titleUz.trim();
      const safeDescUz = descUz.trim() || safeTitleUz;

      const payload = {
        category_id: Number(categoryId),
        title: {
          uz: safeTitleUz,
          ru: titleRu.trim() || safeTitleUz,
          en: titleEn.trim() || safeTitleUz,
        },
        description: {
          uz: safeDescUz,
          ru: descRu.trim() || safeDescUz,
          en: descEn.trim() || safeDescUz,
        },
        price: Number(price),
        old_price: oldPrice.trim() ? Number(oldPrice) : null,
        stock: Number(stock) || 0,
        images,
        attributes: attributesObj,
        is_active: isActive,
      };

      if (editing) {
        await api.patch(`/products/${editing.id}`, payload);
        addToast({ title: "Product Updated", message: payload.title.uz });
      } else {
        await api.post("/products", payload);
        addToast({ title: "Product Created", message: payload.title.uz });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string | Array<{ msg: string }> } } };
      const detail = maybeErr.response?.data?.detail;
      setError(Array.isArray(detail) ? detail[0]?.msg : detail || "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2026]">Mahsulotlarim</h2>
          <p className="text-xs text-[#7E818C]">
            Kameradan rasmga oling yoki galereyadan yuklang, narx va sonini boshqaring.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Mahsulot qo&apos;shish</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-subtle text-[11px] uppercase text-[#7E818C]">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Social Proof</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    Loading your products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    You have not added any products yet.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const title = pickLocalized(p.title, lang);
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                            <ProductImage src={p.images?.[0]} alt={title} />
                          </div>
                          <div>
                            <p className="max-w-[240px] truncate font-bold text-[#1F2026]">
                              {title}
                            </p>
                            {user?.role === "SUPERADMIN" && p.seller && (
                              <p className="text-[11px] font-semibold text-brand">
                                {p.seller.shop_name || p.seller.full_name}
                              </p>
                            )}
                            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#7E818C]">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span>
                                {p.rating_avg.toFixed(1)} ({p.reviews_count})
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#1F2026]">
                          {formatPrice(p.price, lang)}
                        </p>
                        {p.old_price && (
                          <p className="text-[11px] text-gray-400 line-through">
                            {formatPrice(p.old_price, lang)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">{p.stock}</td>
                      <td className="px-4 py-3 text-[11px] text-[#4D5059]">
                        <p>In carts: {p.in_carts_count}</p>
                        <p>Sold: {p.sold_count}</p>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(p)}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition ${
                            p.is_active
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-red-50 text-red-600 hover:bg-red-100"
                          }`}
                        >
                          {p.is_active ? "Active" : "Draft"}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 font-semibold text-gray-700 hover:bg-gray-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 font-semibold text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product CRUD Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 rounded-full p-2 text-gray-400 hover:bg-gray-100"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-extrabold text-[#1F2026]">
              {editing ? "Mahsulotni tahrirlash" : "Yangi mahsulot qo'shish"}
            </h3>

            {error && (
              <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {/* Images Upload + Camera Capture */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-gray-700">
                  Mahsulot rasmlari (avtomatik WebP ga siqiladi)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {images.map((url, idx) => (
                    <div
                      key={url + idx}
                      className="relative h-20 w-20 overflow-hidden rounded-xl border border-gray-200"
                    >
                      <img
                        src={resolveMediaUrl(url) || url}
                        alt="Uploaded"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}

                  <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50/70 px-2 text-center text-emerald-700 transition hover:bg-emerald-50">
                    <Camera className="h-5 w-5" />
                    <span className="mt-1 text-[10px] font-bold leading-tight">
                      {uploading ? "Yuklanmoqda..." : "Rasmga olish"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={uploading}
                      onChange={(e) => {
                        void handleImageUpload(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>

                  <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-brand/40 bg-brand-soft/40 px-2 text-center text-brand transition hover:bg-brand-soft">
                    <ImagePlus className="h-5 w-5" />
                    <span className="mt-1 text-[10px] font-bold leading-tight">
                      {uploading ? "Yuklanmoqda..." : "Galereyadan"}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      disabled={uploading}
                      onChange={(e) => {
                        void handleImageUpload(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Category */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-bold text-gray-700">
                    Kategoriya
                  </label>
                  <button
                    type="button"
                    onClick={() => setQuickCatOpen((v) => !v)}
                    className="text-[11px] font-bold text-brand hover:underline"
                  >
                    {quickCatOpen ? "Yopish" : "+ Yangi kategoriya"}
                  </button>
                </div>
                {(quickCatOpen || categories.length === 0) && (
                  <div className="mb-2 flex gap-2 rounded-xl border border-brand/25 bg-brand-soft/40 p-2">
                    <input
                      type="text"
                      value={quickCatName}
                      onChange={(e) => setQuickCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleQuickCreateCategory();
                        }
                      }}
                      placeholder="Masalan: Oq qurtlar"
                      className="h-9 flex-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs outline-none focus:border-brand"
                    />
                    <button
                      type="button"
                      disabled={creatingCat || !quickCatName.trim()}
                      onClick={() => void handleQuickCreateCategory()}
                      className="h-9 rounded-lg bg-brand px-3 text-xs font-bold text-white hover:bg-brand-hover disabled:opacity-50"
                    >
                      {creatingCat ? "..." : "Qo'shish"}
                    </button>
                  </div>
                )}
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                >
                  {categories.length === 0 && (
                    <option value="">Avval kategoriya qo&apos;shing...</option>
                  )}
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name.uz}
                    </option>
                  ))}
                </select>
              </div>

              {/* Primary Uzbek Title & Description */}
              <div className="space-y-3 rounded-2xl bg-surface-subtle p-3.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Mahsulot nomi *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Masalan: Klassik sho'r Samarqand qurti (500g)"
                    value={titleUz}
                    onChange={(e) => setTitleUz(e.target.value)}
                    className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Tavsifi *
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Mahsulot haqida qisqacha ma'lumot yozing..."
                    value={descUz}
                    onChange={(e) => setDescUz(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-brand"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowTranslations((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition ${
                      showTranslations ? "rotate-180" : ""
                    }`}
                  />
                  <span>Ruscha / Inglizcha tarjimalarni kiritish (ixtiyoriy)</span>
                </button>

                {showTranslations && (
                  <div className="space-y-2 border-t border-gray-200/70 pt-2.5">
                    <input
                      type="text"
                      placeholder="Название (RU) — bo'sh qolsa avtomatik to'ldiriladi"
                      value={titleRu}
                      onChange={(e) => setTitleRu(e.target.value)}
                      className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                    />
                    <input
                      type="text"
                      placeholder="Title (EN) — optional"
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs outline-none focus:border-brand"
                    />
                    <textarea
                      rows={2}
                      placeholder="Описание (RU)"
                      value={descRu}
                      onChange={(e) => setDescRu(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white p-2.5 text-xs outline-none focus:border-brand"
                    />
                    <textarea
                      rows={2}
                      placeholder="Description (EN)"
                      value={descEn}
                      onChange={(e) => setDescEn(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white p-2.5 text-xs outline-none focus:border-brand"
                    />
                  </div>
                )}
              </div>

              {/* Pricing & Stock */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Price (UZS)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Old Price (Optional)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={oldPrice}
                    onChange={(e) => setOldPrice(e.target.value)}
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Stock
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
                  />
                </div>
              </div>

              {/* Dynamic JSON Attributes Builder */}
              <div className="space-y-2 rounded-2xl border border-gray-200 p-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-700">
                    Flexible Attributes (size, color, weight, warranty, etc.)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setAttrs((prev) => [...prev, { key: "", value: "" }])
                    }
                    className="text-xs font-bold text-brand hover:underline"
                  >
                    + Add Attribute
                  </button>
                </div>
                {attrs.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Key (e.g. color)"
                      value={row.key}
                      onChange={(e) =>
                        setAttrs((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, key: e.target.value } : r
                          )
                        )
                      }
                      className="h-9 flex-1 rounded-lg border border-gray-200 px-3 text-xs outline-none focus:border-brand"
                    />
                    <input
                      type="text"
                      placeholder="Value (e.g. Black)"
                      value={row.value}
                      onChange={(e) =>
                        setAttrs((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, value: e.target.value } : r
                          )
                        )
                      }
                      className="h-9 flex-1 rounded-lg border border-gray-200 px-3 text-xs outline-none focus:border-brand"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAttrs((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-brand"
                />
                <span>Sotuvda faol (xaridorlarga ko&apos;rinsin)</span>
              </label>

              <button
                type="submit"
                disabled={saving || uploading}
                className="h-11 w-full rounded-xl bg-brand text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {saving
                  ? "Saqlanmoqda..."
                  : editing
                  ? "O'zgarishlarni saqlash"
                  : "Mahsulotni saqlash"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
