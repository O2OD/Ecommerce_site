"use client";

import { MessageCircle, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { api, WS_BASE_URL } from "@/lib/api";
import { t } from "@/lib/i18n";
import { ChatMessage, ChatRoom } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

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
        if (!useAppStore.getState().activeChatRoomId && res.data.length > 0) {
          setActiveChatRoomId(res.data[0].id);
        }
      })
      .catch(() => {});
  }, [accessToken, notifications.length, setActiveChatRoomId]);

  useEffect(() => {
    if (!accessToken || !activeChatRoomId) return;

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
        addToast({ title: "Chat Error", message: "Could not send message" });
      }
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-extrabold text-[#1F2026]">
        {t(lang, "myChats")}
      </h1>

      <div className="grid h-[70vh] min-h-[460px] overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm md:grid-cols-12">
        {/* Rooms sidebar */}
        <div className="border-b border-gray-100 bg-[#F8F9FA] md:col-span-4 md:border-b-0 md:border-r">
          <div className="h-full divide-y divide-gray-100 overflow-y-auto">
            {rooms.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500">
                {t(lang, "myChats")}
              </div>
            ) : (
              rooms.map((room) => {
                const peer =
                  user.id === room.customer_id ? room.seller : room.customer;
                const active = room.id === activeChatRoomId;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setActiveChatRoomId(room.id)}
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition ${
                      active ? "bg-brand-soft" : "hover:bg-white"
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                      {(peer?.shop_name || peer?.full_name || "S")[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#1F2026]">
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
        </div>

        {/* Messages panel */}
        <div className="flex flex-col md:col-span-8">
          {!activeChatRoomId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
              <MessageCircle className="mr-2 h-5 w-5" />
              {t(lang, "myChats")}
            </div>
          ) : (
            <>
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
