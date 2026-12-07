"use client";

import { Lock, Phone, User as UserIcon, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { api } from "@/lib/api";
import { t } from "@/lib/i18n";
import { TokenResponse } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function AuthModal() {
  const router = useRouter();
  const open = useAppStore((s) => s.authModalOpen);
  const setOpen = useAppStore((s) => s.setAuthModalOpen);
  const setAuthSession = useAppStore((s) => s.setAuthSession);
  const lang = useAppStore((s) => s.lang);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [phone, setPhone] = useState("+998");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        mode === "login"
          ? { phone, password }
          : { phone, password, full_name: fullName };
      const res = await api.post<TokenResponse>(endpoint, payload);
      setAuthSession(res.data);
      setPassword("");
      if (
        res.data.user.role === "SELLER" ||
        res.data.user.role === "SUPERADMIN"
      ) {
        router.push("/dashboard");
      }
    } catch (err: unknown) {
      const maybeErr = err as {
        response?: { data?: { detail?: string | Array<{ msg: string }> } };
      };
      if (!maybeErr.response) {
        setError(
          "Server bilan bog'lanib bo'lmadi. Backend (port 8000) ishlayotganini tekshiring."
        );
      } else {
        const detail = maybeErr.response?.data?.detail;
        if (Array.isArray(detail)) {
          setError(detail[0]?.msg || "Validation error");
        } else {
          setError(detail || "Authentication failed");
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute right-4 top-4 rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <UserIcon className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-xl font-bold text-[#1F2026]">
            {mode === "login" ? t(lang, "loginTitle") : t(lang, "registerTitle")}
          </h2>
          <p className="mt-1 text-xs text-[#7E818C]">
            {mode === "login" ? t(lang, "sellerLoginHint") : "+998 XX XXX XX XX"}
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                {t(lang, "fullName")}
              </label>
              <div className="relative">
                <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ismingiz"
                  className="h-11 w-full rounded-xl border border-gray-200 pl-10 pr-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              {t(lang, "phone")}
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+998XXXXXXXXX"
                className="h-11 w-full rounded-xl border border-gray-200 pl-10 pr-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              {t(lang, "password")}
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-gray-200 pl-10 pr-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-xl bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
          >
            {loading
              ? "..."
              : mode === "login"
              ? t(lang, "login")
              : t(lang, "registerTitle")}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode(mode === "login" ? "register" : "login");
            }}
            className="text-xs font-semibold text-brand hover:underline"
          >
            {mode === "login" ? t(lang, "noAccount") : t(lang, "hasAccount")}
          </button>
        </div>
      </div>
    </div>
  );
}
