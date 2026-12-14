"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { api, registerTokenBridge } from "@/lib/api";
import { normalizeCityName } from "@/lib/uzbekistan";
import {
  AppNotification,
  CartResponse,
  CategoryTree,
  ChatRoom,
  Lang,
  SiteSettings,
  TokenResponse,
  User,
  WishlistItem,
} from "@/lib/types";

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type?: string;
  orderId?: number;
  productIds?: number[];
  roomId?: number;
  senderName?: string;
}

interface AppState {
  hasHydrated: boolean;
  lang: Lang;
  city: string;
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;

  categories: CategoryTree[];
  siteSettings: SiteSettings | null;
  cart: CartResponse | null;
  wishlistItems: WishlistItem[];
  wishlistIds: number[];
  notifications: AppNotification[];

  authModalOpen: boolean;
  chatOpen: boolean;
  activeChatRoomId: number | null;
  searchQuery: string;
  toasts: ToastMessage[];

  setHasHydrated: (val: boolean) => void;
  setLang: (lang: Lang) => void;
  setCity: (city: string) => void;
  setAuthModalOpen: (open: boolean) => void;
  setChatOpen: (open: boolean) => void;
  setActiveChatRoomId: (roomId: number | null) => void;
  setSearchQuery: (q: string) => void;

  setTokens: (access: string, refresh: string) => void;
  setUser: (user: User) => void;
  setAuthSession: (data: TokenResponse) => void;
  logout: () => void;

  addToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;

  fetchPublicData: () => Promise<void>;
  fetchUserData: () => Promise<void>;
  fetchCart: () => Promise<void>;
  fetchWishlist: () => Promise<void>;
  fetchNotifications: () => Promise<void>;

  addToCart: (productId: number, quantity?: number) => Promise<void>;
  updateCartQty: (productId: number, quantity: number) => Promise<void>;
  removeFromCart: (productId: number) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;

  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  pushLiveNotification: (notif: AppNotification) => void;

  openChatWithSeller: (sellerId: number, productId?: number) => Promise<ChatRoom | null>;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hasHydrated: false,
      lang: "uz",
      city: "Samarqand",
      accessToken: null,
      refreshToken: null,
      user: null,

      categories: [],
      siteSettings: null,
      cart: null,
      wishlistItems: [],
      wishlistIds: [],
      notifications: [],

      authModalOpen: false,
      chatOpen: false,
      activeChatRoomId: null,
      searchQuery: "",
      toasts: [],

      setHasHydrated: (val) => set({ hasHydrated: val }),
      setLang: (lang) => set({ lang }),
      setCity: (city) =>
        set({
          city: normalizeCityName(
            city,
            get().siteSettings?.extra_links?.active_regions
          ),
        }),
      setAuthModalOpen: (open) => set({ authModalOpen: open }),
      setChatOpen: (open) => set({ chatOpen: open }),
      setActiveChatRoomId: (roomId) => set({ activeChatRoomId: roomId }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),

      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setUser: (user) => set({ user }),

      setAuthSession: (data) => {
        set({
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          user: data.user,
          authModalOpen: false,
        });
        void get().fetchUserData();
      },

      logout: () => {
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          cart: null,
          wishlistItems: [],
          wishlistIds: [],
          notifications: [],
          chatOpen: false,
          activeChatRoomId: null,
        });
      },

      addToast: (toast) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
        setTimeout(() => {
          get().dismissToast(id);
        }, 6500);
      },

      dismissToast: (id) =>
        set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),

      fetchPublicData: async () => {
        try {
          const [catsRes, settingsRes] = await Promise.all([
            api.get<CategoryTree[]>("/categories"),
            api.get<SiteSettings>("/settings"),
          ]);
          set({
            categories: catsRes.data,
            siteSettings: settingsRes.data,
            city: normalizeCityName(
              get().city,
              settingsRes.data.extra_links?.active_regions
            ),
          });
        } catch {
          // Backend may be offline during static build
        }
      },

      fetchUserData: async () => {
        if (!get().accessToken) return;
        await Promise.all([
          get().fetchCart(),
          get().fetchWishlist(),
          get().fetchNotifications(),
        ]);
      },

      fetchCart: async () => {
        if (!get().accessToken) return;
        try {
          const res = await api.get<CartResponse>("/cart");
          set({ cart: res.data });
        } catch {
          // handled by interceptor
        }
      },

      fetchWishlist: async () => {
        if (!get().accessToken) return;
        try {
          const res = await api.get<{ items: WishlistItem[]; total: number }>("/wishlist");
          set({
            wishlistItems: res.data.items,
            wishlistIds: res.data.items.map((w) => w.product_id),
          });
        } catch {
          // ignore
        }
      },

      fetchNotifications: async () => {
        if (!get().accessToken) return;
        try {
          const res = await api.get<AppNotification[]>("/notifications");
          set({ notifications: res.data });
        } catch {
          // ignore
        }
      },

      addToCart: async (productId, quantity = 1) => {
        if (!get().accessToken) {
          set({ authModalOpen: true });
          return;
        }
        const res = await api.post<CartResponse>("/cart", { product_id: productId, quantity });
        set({ cart: res.data });
      },

      updateCartQty: async (productId, quantity) => {
        if (!get().accessToken) return;
        if (quantity <= 0) {
          await get().removeFromCart(productId);
          return;
        }
        const res = await api.patch<CartResponse>(`/cart/${productId}`, { quantity });
        set({ cart: res.data });
      },

      removeFromCart: async (productId) => {
        if (!get().accessToken) return;
        const res = await api.delete<CartResponse>(`/cart/${productId}`);
        set({ cart: res.data });
      },

      toggleWishlist: async (productId) => {
        if (!get().accessToken) {
          set({ authModalOpen: true });
          return;
        }
        await api.post(`/wishlist/${productId}/toggle`);
        await get().fetchWishlist();
      },

      markNotificationRead: async (id) => {
        try {
          const res = await api.patch<AppNotification>(`/notifications/${id}/read`);
          set((state) => ({
            notifications: state.notifications.map((n) => (n.id === id ? res.data : n)),
          }));
        } catch {
          // ignore
        }
      },

      markAllNotificationsRead: async () => {
        try {
          await api.post("/notifications/read-all");
          set((state) => ({
            notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
          }));
        } catch {
          // ignore
        }
      },

      pushLiveNotification: (notif) => {
        set((state) => {
          const exists = state.notifications.some((n) => n.id === notif.id);
          return {
            notifications: exists ? state.notifications : [notif, ...state.notifications],
          };
        });
        const data = notif.data as
          | {
              order_id?: number;
              product_ids?: number[];
              room_id?: number;
              sender_name?: string;
            }
          | undefined;
        get().addToast({
          title: notif.title,
          message: notif.message,
          type: notif.type,
          orderId: data?.order_id,
          productIds: data?.product_ids,
          roomId: data?.room_id,
          senderName: data?.sender_name,
        });
      },

      openChatWithSeller: async (sellerId, productId) => {
        if (!get().accessToken) {
          set({ authModalOpen: true });
          return null;
        }
        const res = await api.post<ChatRoom>("/chat/rooms", {
          seller_id: sellerId,
          product_id: productId ?? null,
        });
        set({ activeChatRoomId: res.data.id, chatOpen: true });
        return res.data;
      },
    }),
    {
      name: "uzmarket-store",
      partialize: (state) => ({
        lang: state.lang,
        city: state.city,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setCity(state.city);
          state.setHasHydrated(true);
        }
      },
    }
  )
);

registerTokenBridge({
  getAccessToken: () => useAppStore.getState().accessToken,
  getRefreshToken: () => useAppStore.getState().refreshToken,
  setTokens: (access, refresh) => useAppStore.getState().setTokens(access, refresh),
  clearAuth: () => useAppStore.getState().logout(),
});
