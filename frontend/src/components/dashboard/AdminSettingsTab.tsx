"use client";

import { ChevronDown, Globe, ImagePlus, MapPin, Save, Share2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { AccountProfileCard } from "@/components/AccountProfileCard";
import { BrandLogo } from "@/components/BrandLogo";
import { api } from "@/lib/api";
import { SiteSettings } from "@/lib/types";
import { DEFAULT_ACTIVE_REGIONS, UZBEKISTAN_CITIES } from "@/lib/uzbekistan";
import { useAppStore } from "@/store/useAppStore";

export function AdminSettingsTab() {
  const addToast = useAppStore((s) => s.addToast);
  const fetchPublicData = useAppStore((s) => s.fetchPublicData);

  const [brandName, setBrandName] = useState("MyQurt");
  const [logoUrl, setLogoUrl] = useState("");
  const [heroBadge, setHeroBadge] = useState("");
  const [heroTitle, setHeroTitle] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState("");
  const [activeRegions, setActiveRegions] = useState<string[]>(
    DEFAULT_ACTIVE_REGIONS
  );

  const [telegramUrl, setTelegramUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAdminAccount, setShowAdminAccount] = useState(false);

  useEffect(() => {
    api
      .get<SiteSettings>("/settings")
      .then((res) => {
        const extra = res.data.extra_links || {};
        setBrandName(extra.brand_name || "MyQurt");
        setLogoUrl(extra.logo_url || "");
        setHeroBadge(extra.hero_badge || "");
        setHeroTitle(extra.hero_title || "");
        setHeroSubtitle(extra.hero_subtitle || "");
        const parsedRegions = (extra.active_regions || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        setActiveRegions(
          parsedRegions.length > 0 ? parsedRegions : DEFAULT_ACTIVE_REGIONS
        );

        setTelegramUrl(res.data.telegram_url || "");
        setInstagramUrl(res.data.instagram_url || "");
        setYoutubeUrl(res.data.youtube_url || "");
        setFacebookUrl(res.data.facebook_url || "");
        setSupportPhone(res.data.support_phone || "");
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleRegion = (regionName: string) => {
    setActiveRegions((prev) => {
      if (prev.includes(regionName)) {
        if (prev.length === 1) return prev;
        return prev.filter((r) => r !== regionName);
      }
      return [...prev, regionName];
    });
  };

  const handleLogoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("files", files[0]);
      const res = await api.post<{ urls: string[] }>(
        "/products/upload-images",
        formData
      );
      if (res.data.urls[0]) {
        setLogoUrl(res.data.urls[0]);
        addToast({
          title: "Logotip yuklandi",
          message: "Saqlash tugmasini bosib tasdiqlang.",
        });
      }
    } catch (err: unknown) {
      const maybeErr = err as {
        response?: { data?: { detail?: string } };
        message?: string;
      };
      addToast({
        title: "Yuklashda xatolik",
        message:
          maybeErr.response?.data?.detail ||
          maybeErr.message ||
          "Logotip rasmini yuklab bo'lmadi.",
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const extraLinks: Record<string, string> = {
        brand_name: brandName.trim() || "MyQurt",
        active_regions: activeRegions.join(","),
      };
      if (logoUrl.trim()) extraLinks.logo_url = logoUrl.trim();
      if (heroBadge.trim()) extraLinks.hero_badge = heroBadge.trim();
      if (heroTitle.trim()) extraLinks.hero_title = heroTitle.trim();
      if (heroSubtitle.trim()) extraLinks.hero_subtitle = heroSubtitle.trim();

      await api.put("/settings", {
        telegram_url: telegramUrl.trim() || null,
        instagram_url: instagramUrl.trim() || null,
        youtube_url: youtubeUrl.trim() || null,
        facebook_url: facebookUrl.trim() || null,
        support_phone: supportPhone.trim() || null,
        extra_links: extraLinks,
      });
      await fetchPublicData();
      addToast({
        title: "Sozlamalar saqlandi",
        message: "Sayt nomi, logotip, hududlar va havolalar yangilandi.",
      });
    } catch {
      addToast({
        title: "Saqlashda xatolik",
        message: "Havolalar https:// bilan boshlanishini tekshiring.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  }

  return (
    <div className="space-y-6">
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      {/* Brand, Logo & Hero Customization */}
      <div className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-brand" />
          <div>
            <h2 className="text-lg font-extrabold text-[#18201E]">
              Sayt nomi, logotip va bosh sahifa
            </h2>
            <p className="text-xs text-[#7E818C]">
              Sayt nomi va logotipni istalgan payt shu yerdan o&apos;zgartira olasiz.
            </p>
          </div>
        </div>

        {/* Custom Logo Uploader */}
        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface-subtle p-4">
          <BrandLogo logoUrl={logoUrl || null} brandName={brandName} size="md" />
          <div className="flex-1">
            <p className="text-xs font-bold text-[#18201E]">Sayt logotipi</p>
            <p className="text-[11px] text-[#7E818C]">
              O&apos;zingizning rasm/logotipingizni yuklashingiz yoki standart Qurt ikonasini qoldirishingiz mumkin.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-soft px-3.5 py-2 text-xs font-bold text-brand transition hover:bg-brand hover:text-white">
              <ImagePlus className="h-4 w-4" />
              <span>{uploadingLogo ? "Yuklanmoqda..." : "Rasm yuklash"}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingLogo}
                onChange={(e) => {
                  void handleLogoUpload(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
            {logoUrl && (
              <button
                type="button"
                onClick={() => setLogoUrl("")}
                className="inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Standart</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Sayt nomi (Brend)
            </label>
            <input
              type="text"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="MyQurt"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Bosh sahifa nishoni (ixtiyoriy)
            </label>
            <input
              type="text"
              value={heroBadge}
              onChange={(e) => setHeroBadge(e.target.value)}
              placeholder="Samarqand • Tabiiy mahsulotlar"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Bosh sahifa katta sarlavhasi (ixtiyoriy)
          </label>
          <input
            type="text"
            value={heroTitle}
            onChange={(e) => setHeroTitle(e.target.value)}
            placeholder="Samarqandning sara qurtlari"
            className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Qisqa tavsif (ixtiyoriy)
          </label>
          <input
            type="text"
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            placeholder="To'g'ridan-to'g'ri buyurtma, jonli chat va halol sharhlar."
            className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
          />
        </div>
      </div>

      {/* Active Regions Toggle */}
      <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-brand" />
          <div>
            <h2 className="text-lg font-extrabold text-[#18201E]">
              Faol hududlar (Viloyatlar)
            </h2>
            <p className="text-xs text-[#7E818C]">
              Hozircha faqat ishlayotgan hududlarni belgilang. Keyinchalik boshqa viloyatlarni yoqishingiz mumkin.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {UZBEKISTAN_CITIES.map((region) => {
            const checked = activeRegions.includes(region.name);
            return (
              <button
                key={region.name}
                type="button"
                onClick={() => toggleRegion(region.name)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  checked
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-gray-200 bg-white text-gray-500 hover:border-gray-300"
                }`}
              >
                {checked ? "✓ " : ""}
                {region.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Social Media & Contact */}
      <div className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Share2 className="h-5 w-5 text-brand" />
          <div>
            <h2 className="text-lg font-extrabold text-[#18201E]">
              Ijtimoiy tarmoqlar va aloqa
            </h2>
            <p className="text-xs text-[#7E818C]">
              Sayt tepasi va pastki qismida ko&apos;rinadi.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Telegram URL
            </label>
            <input
              type="url"
              value={telegramUrl}
              onChange={(e) => setTelegramUrl(e.target.value)}
              placeholder="https://t.me/myqurt_uz"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Instagram URL
            </label>
            <input
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="https://instagram.com/myqurt_uz"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              YouTube URL
            </label>
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://youtube.com/@myqurt_uz"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Facebook URL
            </label>
            <input
              type="url"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              placeholder="https://facebook.com/myqurt_uz"
              className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Qo&apos;llab-quvvatlash telefoni
          </label>
          <input
            type="text"
            value={supportPhone}
            onChange={(e) => setSupportPhone(e.target.value)}
            placeholder="+998XXXXXXXXX"
            className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
          />
        </div>

        <button
          type="submit"
          disabled={saving || uploadingLogo}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-hover disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Saqlanmoqda..." : "Sozlamalarni saqlash"}</span>
        </button>
      </div>
    </form>

    <div className="max-w-3xl">
      <button
        type="button"
        onClick={() => setShowAdminAccount((v) => !v)}
        className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-[#18201E] shadow-sm hover:border-brand hover:text-brand"
      >
        <ChevronDown
          className={`h-4 w-4 transition ${showAdminAccount ? "rotate-180" : ""}`}
        />
        <span>Admin ismi va parolini o&apos;zgartirish</span>
      </button>

      {showAdminAccount && (
        <div className="mt-4">
          <AccountProfileCard />
        </div>
      )}
    </div>
    </div>
  );
}
