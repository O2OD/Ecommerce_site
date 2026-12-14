"use client";

import { Bell, MessageCircle, Star, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { WS_BASE_URL } from "@/lib/api";
import { t } from "@/lib/i18n";
import { AppNotification } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function AppInitializer() {
  const router = useRouter();
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const accessToken = useAppStore((s) => s.accessToken);
  const user = useAppStore((s) => s.user);
  const lang = useAppStore((s) => s.lang);
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const setChatOpen = useAppStore((s) => s.setChatOpen);
  const setActiveChatRoomId = useAppStore((s) => s.setActiveChatRoomId);
  const fetchPublicData = useAppStore((s) => s.fetchPublicData);
  const fetchUserData = useAppStore((s) => s.fetchUserData);
  const pushLiveNotification = useAppStore((s) => s.pushLiveNotification);
  const siteSettings = useAppStore((s) => s.siteSettings);

  useEffect(() => {
    const customBrand = siteSettings?.extra_links?.brand_name?.trim();
    if (customBrand) {
      document.title = `${customBrand} — Marketplace`;
    }
  }, [siteSettings]);

  useEffect(() => {
    void fetchPublicData();
  }, [fetchPublicData]);

  useEffect(() => {
    if (!hasHydrated || !accessToken) return;
    void fetchUserData();
  }, [hasHydrated, accessToken, fetchUserData]);

  useEffect(() => {
    if (!hasHydrated || !accessToken) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let stopped = false;

    const connect = () => {
      if (stopped) return;
      ws = new WebSocket(
        `${WS_BASE_URL}/ws/notifications?token=${encodeURIComponent(accessToken)}`
      );

      ws.onopen = () => {
        pingTimer = setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send("ping");
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as {
            event?: string;
            notification?: AppNotification;
          };
          if (payload.event === "notification" && payload.notification) {
            pushLiveNotification(payload.notification);
          }
        } catch {
          // ignore non-json
        }
      };

      ws.onclose = () => {
        if (pingTimer) clearInterval(pingTimer);
        if (!stopped) {
          reconnectTimer = setTimeout(connect, 4000);
        }
      };
    };

    connect();

    return () => {
      stopped = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [hasHydrated, accessToken, pushLiveNotification]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-20 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
      {toasts.map((toast) => {
        const isChat = toast.type === "CHAT_MESSAGE";
        const senderDisplay =
          toast.senderName ||
          (isChat && toast.message.includes(":")
            ? toast.message.split(":")[0]
            : toast.title);
        const bodyDisplay =
          isChat && toast.message.includes(":")
            ? toast.message.split(":").slice(1).join(":").trim()
            : toast.message;

        return (
          <div
            key={toast.id}
            className={`rounded-2xl border bg-white p-4 shadow-xl ring-1 ring-black/5 ${
              isChat ? "border-[#0095F6]/30" : "border-brand/20"
            }`}
          >
            <div className="flex items-start gap-3">
              {isChat ? (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0095F6] to-[#0F766E] text-sm font-extrabold text-white">
                  {(senderDisplay || "M")[0]?.toUpperCase()}
                </div>
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  {toast.type === "ORDER_DELIVERED" ? (
                    <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-[#18201E]">
                  {isChat ? senderDisplay : toast.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-[#4D5059]">
                  {bodyDisplay}
                </p>

                {isChat && (
                  <button
                    type="button"
                    onClick={() => {
                      dismissToast(toast.id);
                      if (user && user.role !== "CUSTOMER") {
                        router.push("/dashboard");
                      } else if (toast.roomId) {
                        setActiveChatRoomId(toast.roomId);
                        setChatOpen(true);
                      } else {
                        router.push("/chat");
                      }
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#0095F6] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Javob yozish</span>
                  </button>
                )}

                {toast.type === "ORDER_DELIVERED" && (
                  <Link
                    href="/profile"
                    onClick={() => dismissToast(toast.id)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-hover"
                  >
                    <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                    <span>{t(lang, "ratePurchase")}</span>
                  </Link>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
