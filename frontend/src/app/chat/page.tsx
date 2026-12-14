"use client";

import { ArrowLeft, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { api, WS_BASE_URL } from "@/lib/api";
import { pickLocalized, t } from "@/lib/i18n";
import { ChatMessage, ChatRoom } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

function formatShortTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ChatPage() {
  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const lang = useAppStore((s) => s.lang);
  const notifications = useAppStore((s) => s.notifications);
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
    if (!accessToken) return;
    void api
      .get<ChatRoom[]>("/chat/rooms")
      .then((res) => {
        setRooms(res.data);
      })
      .catch(() => {});
  }, [accessToken, notifications.length]);

  useEffect(() => {
    if (!accessToken || !activeChatRoomId) return;

    let cancelled = false;
    void api
      .get<ChatMessage[]>(`/chat/rooms/${activeChatRoomId}/messages`)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.data);
          setRooms((prev) =>
            prev.map((r) =>
              r.id === activeChatRoomId ? { ...r, unread_count: 0 } : r
            )
          );
        }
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
          const incoming = parsed.message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          setRooms((prev) =>
            prev.map((r) =>
              r.id === incoming.room_id
                ? {
                    ...r,
                    last_message: incoming.content,
                    last_message_at: incoming.created_at,
                    unread_count: 0,
                  }
                : r
            )
          );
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
  }, [accessToken, activeChatRoomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <MessageCircle className="mx-auto h-14 w-14 text-brand/40" />
        <h1 className="mt-4 text-xl font-bold">{t(lang, "myChats")}</h1>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="mt-5 rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white"
        >
          {t(lang, "login")}
        </button>
      </div>
    );
  }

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
        addToast({ title: "Chat", message: "Xabar yuborib bo'lmadi" });
      }
    }
  };

  const activeRoom = rooms.find((r) => r.id === activeChatRoomId) || null;
  const isSellerViewing = activeRoom && user.id === activeRoom.seller_id;
  const activePeer = activeRoom
    ? user.id === activeRoom.customer_id
      ? activeRoom.seller
      : activeRoom.customer
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-extrabold text-[#18201E]">
        {t(lang, "myChats")}
      </h1>

      <div className="grid h-[72vh] min-h-[480px] overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm md:grid-cols-12">
        {/* Rooms sidebar */}
        <div
          className={`flex-col border-gray-100 bg-white md:col-span-4 md:flex md:border-r ${
            activeChatRoomId ? "hidden" : "flex"
          }`}
        >
          <div className="h-full divide-y divide-gray-100 overflow-y-auto">
            {rooms.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500">
                Hozircha suhbatlar yo&apos;q
              </div>
            ) : (
              rooms.map((room) => {
                const peer =
                  user.id === room.customer_id ? room.seller : room.customer;
                const active = room.id === activeChatRoomId;
                const hasUnread = (room.unread_count || 0) > 0;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setActiveChatRoomId(room.id)}
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition ${
                      active
                        ? "bg-brand-soft"
                        : hasUnread
                        ? "bg-[#F0F8FF]/70 hover:bg-[#F0F8FF]"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                      {(peer?.shop_name || peer?.full_name || "S")[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${
                            hasUnread
                              ? "font-extrabold text-[#18201E]"
                              : "font-semibold text-[#18201E]"
                          }`}
                        >
                          {peer?.shop_name || peer?.full_name}
                        </p>
                        <span className="shrink-0 text-[10px] text-[#7E818C]">
                          {formatShortTime(
                            room.last_message_at || room.updated_at
                          )}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            hasUnread
                              ? "font-bold text-[#18201E]"
                              : "text-[#7E818C]"
                          }`}
                        >
                          {room.last_message ||
                            (room.product_title
                              ? pickLocalized(room.product_title, lang)
                              : "Suhbat")}
                        </p>
                        {hasUnread && (
                          <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#0095F6] px-1 text-[10px] font-bold text-white">
                            {room.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Messages panel */}
        <div
          className={`flex-col md:col-span-8 md:flex ${
            activeChatRoomId ? "flex" : "hidden"
          }`}
        >
          {!activeRoom ? (
            <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
              <MessageCircle className="mr-2 h-5 w-5" />
              Suhbatni tanlang
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveChatRoomId(null)}
                    className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <p className="text-sm font-extrabold text-[#18201E]">
                      {activePeer?.shop_name || activePeer?.full_name}
                    </p>
                    {isSellerViewing && activeRoom.customer && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-[#4D5059]">
                        {activeRoom.customer.phone && (
                          <a
                            href={`tel:${activeRoom.customer.phone}`}
                            className="inline-flex items-center gap-1 font-bold text-brand"
                          >
                            <Phone className="h-3 w-3" />
                            {activeRoom.customer.phone}
                          </a>
                        )}
                        {activeRoom.customer.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-amber-600" />
                            {activeRoom.customer.city}
                            {activeRoom.customer.district
                              ? `, ${activeRoom.customer.district}`
                              : ""}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-surface-subtle p-4">
                {messages.map((msg) => {
                  const mine = msg.sender_id === user.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          mine
                            ? "rounded-br-sm bg-brand text-white"
                            : "rounded-bl-sm bg-white text-[#18201E]"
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
                className="flex items-center gap-2 border-t border-gray-100 bg-white p-3"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t(lang, "typeMessage")}
                  className="h-11 flex-1 rounded-xl bg-surface-muted px-4 text-sm outline-none focus:ring-2 focus:ring-brand/20"
                />
                <button
                  type="submit"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white transition hover:bg-brand-hover"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">{t(lang, "send")}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
