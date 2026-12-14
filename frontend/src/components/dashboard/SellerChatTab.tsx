"use client";

import {
  ArrowLeft,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Search,
  Send,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { api, WS_BASE_URL } from "@/lib/api";
import { pickLocalized } from "@/lib/i18n";
import { ChatMessage, ChatRoom } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

function formatShortTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function SellerChatTab() {
  const user = useAppStore((s) => s.user);
  const lang = useAppStore((s) => s.lang);
  const accessToken = useAppStore((s) => s.accessToken);
  const notifications = useAppStore((s) => s.notifications);
  const addToast = useAppStore((s) => s.addToast);

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [roomSearch, setRoomSearch] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const fetchRooms = useCallback(() => {
    if (!accessToken) return;
    void api
      .get<ChatRoom[]>("/chat/rooms")
      .then((res) => {
        setRooms(res.data);
      })
      .catch(() => {});
  }, [accessToken]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms, notifications.length]);

  useEffect(() => {
    if (!accessToken || !selectedRoomId) return;

    let cancelled = false;
    api
      .get<ChatMessage[]>(`/chat/rooms/${selectedRoomId}/messages`)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.data);
          setRooms((prev) =>
            prev.map((r) =>
              r.id === selectedRoomId ? { ...r, unread_count: 0 } : r
            )
          );
        }
      })
      .catch(() => {
        if (!cancelled) setMessages([]);
      });

    const ws = new WebSocket(
      `${WS_BASE_URL}/ws/chat/${selectedRoomId}?token=${encodeURIComponent(accessToken)}`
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
  }, [accessToken, selectedRoomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !selectedRoomId) return;
    setDraft("");

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ content }));
    } else {
      try {
        const res = await api.post<ChatMessage>(
          `/chat/rooms/${selectedRoomId}/messages`,
          { content }
        );
        setMessages((prev) =>
          prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]
        );
        setRooms((prev) =>
          prev.map((r) =>
            r.id === selectedRoomId
              ? {
                  ...r,
                  last_message: res.data.content,
                  last_message_at: res.data.created_at,
                }
              : r
          )
        );
      } catch {
        setDraft(content);
        addToast({ title: "Xatolik", message: "Xabar yuborib bo'lmadi" });
      }
    }
  };

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || null;
  const totalUnread = rooms.reduce((acc, r) => acc + (r.unread_count || 0), 0);
  const filteredRooms = rooms.filter((r) => {
    const q = roomSearch.trim().toLowerCase();
    if (!q) return true;
    const name = (r.customer?.full_name || "").toLowerCase();
    const phone = (r.customer?.phone || "").toLowerCase();
    return name.includes(q) || phone.includes(q);
  });

  return (
    <div className="grid h-[76vh] min-h-[500px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm md:grid-cols-12">
      {/* Left: Instagram-style DM inbox list */}
      <div
        className={`flex flex-col border-gray-100 bg-white md:col-span-5 md:border-r lg:col-span-4 ${
          selectedRoomId ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#18201E]">Xabarlar</h2>
            {totalUnread > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#0095F6] px-1.5 text-[10px] font-extrabold text-white">
                {totalUnread}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-[#7E818C]">
            {rooms.length} ta suhbat
          </span>
        </div>

        <div className="border-b border-gray-100 px-3 py-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Ism yoki telefon..."
              className="h-9 w-full rounded-xl bg-surface-muted pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
        </div>

        <div className="flex-1 divide-y divide-gray-100 overflow-y-auto">
          {filteredRooms.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center text-xs text-gray-400">
              <MessageCircle className="mb-2 h-8 w-8 text-gray-300" />
              Hozircha mijozlardan xabarlar yo&apos;q.
            </div>
          ) : (
            filteredRooms.map((room) => {
              const customer = room.customer;
              const active = room.id === selectedRoomId;
              const hasUnread = (room.unread_count || 0) > 0;
              const timeLabel = formatShortTime(
                room.last_message_at || room.updated_at
              );

              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedRoomId(room.id)}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
                    active
                      ? "bg-brand-soft/70"
                      : hasUnread
                      ? "bg-[#F0F8FF]/70 hover:bg-[#F0F8FF]"
                      : "hover:bg-gray-50"
                  }`}
                >
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0F766E] to-[#134E4A] text-sm font-bold text-white">
                    {(customer?.full_name || "M")[0]?.toUpperCase()}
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
                        {customer?.full_name || `Mijoz #${room.customer_id}`}
                      </p>
                      <span
                        className={`shrink-0 text-[10px] ${
                          hasUnread
                            ? "font-bold text-[#0095F6]"
                            : "text-[#7E818C]"
                        }`}
                      >
                        {timeLabel}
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
                            : "Yangi suhbat")}
                      </p>

                      {hasUnread && (
                        <span className="flex shrink-0 items-center gap-1">
                          <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0095F6] px-1 text-[10px] font-bold text-white">
                            {room.unread_count}
                          </span>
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

      {/* Right: Customer Lichka & Thread */}
      <div
        className={`flex flex-col md:col-span-7 lg:col-span-8 ${
          selectedRoomId ? "flex" : "hidden md:flex"
        }`}
      >
        {!selectedRoom ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-surface-subtle p-6 text-center text-xs text-gray-400">
            <MessageCircle className="mb-2 h-10 w-10 text-brand/30" />
            <p className="font-semibold text-[#4D5059]">
              Xabarni o&apos;qish va javob berish uchun mijozni tanlang
            </p>
          </div>
        ) : (
          <>
            {/* Customer Lichka Profile Header */}
            <div className="border-b border-gray-100 bg-white px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRoomId(null)}
                    className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 md:hidden"
                    aria-label="Orqaga"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                    {(selectedRoom.customer?.full_name || "M")[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#18201E]">
                      {selectedRoom.customer?.full_name ||
                        `Mijoz #${selectedRoom.customer_id}`}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#4D5059]">
                      {selectedRoom.customer?.phone && (
                        <a
                          href={`tel:${selectedRoom.customer.phone}`}
                          className="inline-flex items-center gap-1 font-bold text-brand hover:underline"
                        >
                          <Phone className="h-3 w-3" />
                          {selectedRoom.customer.phone}
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-amber-600" />
                        {selectedRoom.customer?.city
                          ? `${selectedRoom.customer.city}${
                              selectedRoom.customer.district
                                ? `, ${selectedRoom.customer.district}`
                                : ""
                            }`
                          : "Manzil buyurtmadan keyin ko'rinadi"}
                      </span>
                    </div>
                  </div>
                </div>

                {selectedRoom.product_title && (
                  <div className="hidden items-center gap-1.5 rounded-xl bg-surface-subtle px-3 py-1.5 text-[11px] font-semibold text-[#4D5059] sm:inline-flex">
                    <Package className="h-3.5 w-3.5 text-brand" />
                    <span className="max-w-[180px] truncate">
                      {pickLocalized(selectedRoom.product_title, lang)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-2.5 overflow-y-auto bg-surface-subtle p-4">
              {messages.map((msg) => {
                const mine = msg.sender_id === user?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2 text-xs leading-relaxed shadow-sm ${
                        mine
                          ? "rounded-br-sm bg-brand text-white"
                          : "rounded-bl-sm bg-white text-[#18201E]"
                      }`}
                    >
                      <p>{msg.content}</p>
                      <p
                        className={`mt-1 text-[9px] ${
                          mine ? "text-white/70 text-right" : "text-gray-400"
                        }`}
                      >
                        {formatShortTime(msg.created_at)}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-gray-100 bg-white p-3"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Mijozga javob yozing..."
                className="h-10 flex-1 rounded-xl bg-surface-muted px-4 text-xs outline-none focus:ring-2 focus:ring-brand/20"
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Yuborish</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
