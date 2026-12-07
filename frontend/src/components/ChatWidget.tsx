"use client";

import { ArrowLeft, MessageCircle, Send, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { api, WS_BASE_URL } from "@/lib/api";
import { t } from "@/lib/i18n";
import { ChatMessage, ChatRoom } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function ChatWidget() {
  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const lang = useAppStore((s) => s.lang);
  const notifications = useAppStore((s) => s.notifications);
  const chatOpen = useAppStore((s) => s.chatOpen);
  const setChatOpen = useAppStore((s) => s.setChatOpen);
  const activeChatRoomId = useAppStore((s) => s.activeChatRoomId);
  const setActiveChatRoomId = useAppStore((s) => s.setActiveChatRoomId);
  const setAuthModalOpen = useAppStore((s) => s.setAuthModalOpen);
  const addToast = useAppStore((s) => s.addToast);

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!chatOpen || !accessToken) return;
    void api
      .get<ChatRoom[]>("/chat/rooms")
      .then((res) => setRooms(res.data))
      .catch(() => {});
  }, [chatOpen, accessToken, notifications.length]);

  useEffect(() => {
    if (!chatOpen || !activeChatRoomId || !accessToken) return;

    let cancelled = false;
    void api
      .get<ChatMessage[]>(`/chat/rooms/${activeChatRoomId}/messages`)
      .then((res) => {
        if (!cancelled) setMessages(res.data);
      })
      .catch(() => {
        if (!cancelled) setMessages([]);
      });

    const ws = new WebSocket(
      `${WS_BASE_URL}/ws/chat/${activeChatRoomId}?token=${encodeURIComponent(accessToken)}`
    );
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as {
          event?: string;
          message?: ChatMessage;
        };
        if (parsed.event === "chat_message" && parsed.message) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === parsed.message!.id)) return prev;
            return [...prev, parsed.message!];
          });
        }
      } catch {
        // ignore
      }
    };

    return () => {
      cancelled = true;
      ws.close();
      wsRef.current = null;
    };
  }, [chatOpen, activeChatRoomId, accessToken]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !activeChatRoomId) return;
    setDraft("");

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ content }));
    } else {
      try {
        const res = await api.post<ChatMessage>(
          `/chat/rooms/${activeChatRoomId}/messages`,
          { content }
        );
        setMessages((prev) =>
          prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]
        );
      } catch {
        setDraft(content);
        addToast({ title: "Chat Error", message: "Could not send message" });
      }
    }
  };

  const activeRoom = rooms.find((r) => r.id === activeChatRoomId);
  const activePeer = activeRoom
    ? user?.id === activeRoom.customer_id
      ? activeRoom.seller
      : activeRoom.customer
    : null;

  return (
    <>
      {/* Floating launcher button on desktop */}
      {!chatOpen && (
        <button
          type="button"
          onClick={() => {
            if (!accessToken) {
              setAuthModalOpen(true);
              return;
            }
            setChatOpen(true);
          }}
          aria-label={t(lang, "myChats")}
          className="fixed bottom-20 right-4 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-brand p-3.5 text-white shadow-xl transition hover:scale-105 hover:bg-brand-hover md:bottom-6 md:right-6"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {/* Drawer */}
      {chatOpen && (
        <div className="fixed bottom-16 right-3 z-50 flex h-[480px] w-[calc(100vw-1.5rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl md:bottom-6 md:right-6">
          {/* Header */}
          <div className="flex items-center justify-between bg-brand px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              {activeChatRoomId && (
                <button
                  type="button"
                  onClick={() => setActiveChatRoomId(null)}
                  className="rounded-lg p-1 hover:bg-white/20"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <div>
                <p className="text-sm font-bold">
                  {activePeer
                    ? activePeer.shop_name || activePeer.full_name
                    : t(lang, "myChats")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                href="/chat"
                onClick={() => setChatOpen(false)}
                className="rounded-lg px-2 py-1 text-[11px] font-semibold hover:bg-white/20"
              >
                Full
              </Link>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="rounded-lg p-1 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          {!activeChatRoomId ? (
            <div className="flex-1 divide-y divide-gray-100 overflow-y-auto">
              {rooms.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-gray-500">
                  <MessageCircle className="mb-2 h-8 w-8 text-brand/40" />
                  <p>{t(lang, "myChats")}</p>
                </div>
              ) : (
                rooms.map((room) => {
                  const peer =
                    user?.id === room.customer_id ? room.seller : room.customer;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setActiveChatRoomId(room.id)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-gray-50"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                        {(peer?.shop_name || peer?.full_name || "S")[0]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#1F2026]">
                          {peer?.shop_name || peer?.full_name}
                        </p>
                        {room.product_id && (
                          <p className="text-[11px] text-[#7E818C]">
                            Product #{room.product_id}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-2.5 overflow-y-auto bg-surface-subtle p-3.5">
                {messages.map((msg) => {
                  const mine = msg.sender_id === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                          mine
                            ? "rounded-br-sm bg-brand text-white"
                            : "rounded-bl-sm bg-white text-[#1F2026]"
                        }`}
                      >
                        <p>{msg.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-gray-100 bg-white p-2.5"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t(lang, "typeMessage")}
                  className="h-9 flex-1 rounded-xl bg-surface-muted px-3 text-xs outline-none focus:ring-2 focus:ring-brand/20"
                />
                <button
                  type="submit"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white transition hover:bg-brand-hover"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
