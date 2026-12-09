"use client";

import { Package } from "lucide-react";
import { useState } from "react";

import { resolveMediaUrl } from "@/lib/api";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = "" }: ProductImageProps) {
  const resolved = resolveMediaUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (resolved && resolved !== failedSrc) {
    return (
      <img
        src={resolved}
        alt={alt}
        loading="lazy"
        onError={() => setFailedSrc(resolved)}
        className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F4EEFF] via-[#FAF7FF] to-[#EFE6FF] text-brand/60 transition-transform duration-300 group-hover:scale-105 ${className}`}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/80 shadow-sm">
        <Package className="h-8 w-8 text-brand" />
      </div>
      <span className="mt-2 max-w-[80%] truncate px-2 text-center text-xs font-medium text-brand/70">
        {alt}
      </span>
    </div>
  );
}
