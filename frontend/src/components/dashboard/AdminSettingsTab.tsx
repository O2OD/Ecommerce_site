"use client";

import { Globe, MapPin, Save, Share2 } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { SiteSettings } from "@/lib/types";
import { DEFAULT_ACTIVE_REGIONS, UZBEKISTAN_CITIES } from "@/lib/uzbekistan";
import { useAppStore } from "@/store/useAppStore";

export function AdminSettingsTab() {
  const addToast = useAppStore((s) => s.addToast);
  const fetchPublicData = useAppStore((s) => s.fetchPublicData);

  const [brandName, setBrandName] = useState("QurtMarket");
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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<SiteSettings>("/settings")
      .then((res) => {
        const extra = res.data.extra_links || {};
        setBrandName(extra.brand_name || "QurtMarket");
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const extraLinks: Record<string, string> = {
        brand_name: brandName.trim() || "QurtMarket",
        active_regions: activeRegions.join(","),
      };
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
        message: "Sayt nomi, hududlar va havolalar darhol yangilandi.",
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
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      {/* Brand & Hero Customization */}
      <div className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-brand" />
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2026]">
              Sayt nomi va bosh sahifa matnlari
            </h2>
            <p className="text-xs text-[#7E818C]">
              Sayt nomini istalgan payt shu yerdan o&apos;zgartirishingiz mumkin (kodsiz).
            </p>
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
              placeholder="QurtMarket"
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
              placeholder="Samarqand • Milliy va universal bozor"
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
            placeholder="Samarqandning sara qurtlari va kerakli mahsulotlar"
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
            placeholder="Sotuvchilardan to'g'ridan-to'g'ri buyurtma, jonli chat va halol sharhlar."
            className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
          />
        </div>
      </div>

      {/* Active Regions Toggle */}
      <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-brand" />
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2026]">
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
            <h2 className="text-lg font-extrabold text-[#1F2026]">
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
              placeholder="https://t.me/qurt_market_uz"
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
              placeholder="https://instagram.com/qurt_market_uz"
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
              placeholder="https://youtube.com/@qurt_market_uz"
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
              placeholder="https://facebook.com/qurt_market_uz"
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
            placeholder="+998901234567"
            className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-hover disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Saqlanmoqda..." : "Sozlamalarni saqlash"}</span>
        </button>
      </div>
    </form>
  );
}
