"use client";

import { Star, X } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import { t } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

interface ReviewModalProps {
  open: boolean;
  productId: number;
  productTitle: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ReviewModal({
  open,
  productId,
  productTitle,
  onClose,
  onSuccess,
}: ReviewModalProps) {
  const lang = useAppStore((s) => s.lang);
  const addToast = useAppStore((s) => s.addToast);

  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/reviews", {
        product_id: productId,
        rating,
        comment: comment.trim() || null,
      });
      addToast({
        title: t(lang, "ratePurchase"),
        message: productTitle,
      });
      setComment("");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const maybeErr = err as { response?: { data?: { detail?: string } } };
      setError(maybeErr.response?.data?.detail || "Could not submit review");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="text-lg font-bold text-[#1F2026]">
          {t(lang, "ratePurchase")}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-[#7E818C]">{productTitle}</p>

        {error && (
          <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center justify-center gap-2 py-2">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hovered || rating);
              return (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  onClick={() => setRating(star)}
                  className="p-1 transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-9 w-9 ${
                      active ? "fill-amber-400 text-amber-400" : "text-gray-300"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <textarea
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t(lang, "reviewCommentPlaceholder")}
            className="w-full rounded-2xl border border-gray-200 p-3.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
          />

          <button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-xl bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
          >
            {submitting ? "..." : t(lang, "submitReview")}
          </button>
        </form>
      </div>
    </div>
  );
}
