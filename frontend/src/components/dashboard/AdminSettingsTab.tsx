"use client";

import { Save } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { SiteSettings } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function AdminSettingsTab() {
  const addToast = useAppStore((s) => s.addToast);
  const fetchPublicData = useAppStore((s) => s.fetchPublicData);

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
        setTelegramUrl(res.data.telegram_url || "");
        setInstagramUrl(res.data.instagram_url || "");
        setYoutubeUrl(res.data.youtube_url || "");
        setFacebookUrl(res.data.facebook_url || "");
        setSupportPhone(res.data.support_phone || "");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put("/settings", {
        telegram_url: telegramUrl.trim() || null,
        instagram_url: instagramUrl.trim() || null,
        youtube_url: youtubeUrl.trim() || null,
        facebook_url: facebookUrl.trim() || null,
        support_phone: supportPhone.trim() || null,
      });
      await fetchPublicData();
      addToast({
        title: "Settings Saved",
        message: "Social media links updated across the storefront.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  }

  return (
    <form
      onSubmit={handleSave}
      className="max-w-2xl space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
    >
      <div>
        <h2 className="text-lg font-extrabold text-[#1F2026]">
          Social Media & Contact Settings
        </h2>
        <p className="text-xs text-[#7E818C]">
          Displayed in the storefront header & footer (&quot;Bizni kuzating&quot;).
        </p>
      </div>

      <div className="space-y-3">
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

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Support Phone
          </label>
          <input
            type="text"
            value={supportPhone}
            onChange={(e) => setSupportPhone(e.target.value)}
            placeholder="+998712000000"
            className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brand"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-hover disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        <span>{saving ? "Saving..." : "Save Settings"}</span>
      </button>
    </form>
  );
}
