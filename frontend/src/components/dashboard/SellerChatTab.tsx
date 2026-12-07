"use client";

import { MessageCircle, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { api, WS_BASE_URL } from "@/lib/api";
import { ChatMessage, ChatRoom } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

export function SellerChatTab() {
  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const notifications = useAppStore((s) => s.notifications);
  const addToast = useAppStore((s) => s.addToast);

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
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
        setSelectedRoomId((prev) =>
          prev === null && res.data.length > 0 ? res.data[0].id : prev
        );
      })
      .catch(() => {});
  }, [accessToken, notifications.length]);

  useEffect(() => {
    if (!accessToken || !selectedRoomId) return;

    let cancelled = false;
    api
      .get<ChatMessage[]>(`/chat/rooms/${selectedRoomId}/messages`)
      .then((res) => {
        if (!cancelled) setMessages(res.data);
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
      } catch {
        setDraft(content);
        addToast({ title: "Chat Error", message: "Could not send reply" });
      }
    }
  };

  return (
    <div className="grid h-[72vh] min-h-[480px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm md:grid-cols-12">
      <div className="border-b border-gray-100 bg-surface-subtle md:col-span-4 md:border-b-0 md:border-r">
        <div className="border-b border-gray-100 px-4 py-3 text-xs font-extrabold uppercase text-[#7E818C]">
          Mijozlar murojaatlari ({rooms.length})
        </div>
        <div className="divide-y divide-gray-100 overflow-y-auto">
          {rooms.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-400">
              Hozircha mijozlardan xabarlar yo&apos;q.
            </div>
          ) : (
            rooms.map((room) => {
              const customer = room.customer;
              const active = room.id === selectedRoomId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedRoomId(room.id)}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
                    active ? "bg-brand-soft" : "hover:bg-white"
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                    {(customer?.full_name || "C")[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#1F2026]">
                      {customer?.full_name || `Customer #${room.customer_id}`}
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
      </div>

      <div className="flex flex-col md:col-span-8">
        {!selectedRoomId ? (
          <div className="flex flex-1 items-center justify-center text-xs text-gray-400">
            <MessageCircle className="mr-2 h-5 w-5" />
            Javob yozish uchun suhbatni tanlang
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto bg-surface-subtle p-4">
              {messages.map((msg) => {
                const mine = msg.sender_id === user?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2 text-xs leading-relaxed shadow-sm ${
                        mine
                          ? "rounded-br-sm bg-brand text-white"
                          : "rounded-bl-sm bg-white text-[#1F2026]"
                      }`}
                    >
                      {msg.content}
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
                placeholder="Mijozga javob yozing..."
                className="h-10 flex-1 rounded-xl bg-surface-muted px-4 text-xs outline-none focus:ring-2 focus:ring-brand/20"
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
              >
                <Send className="h-3.5 w-3.5" />
                Yuborish
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
