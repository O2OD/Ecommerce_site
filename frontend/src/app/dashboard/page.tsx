"use client";

import {
  ArrowLeft,
  BarChart3,
  FolderTree,
  LogOut,
  MessageCircle,
  Package,
  Settings,
  ShoppingCart,
  Store,
  UserCog,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AccountProfileCard } from "@/components/AccountProfileCard";
import { AdminAnalyticsTab } from "@/components/dashboard/AdminAnalyticsTab";
import { AdminCategoriesTab } from "@/components/dashboard/AdminCategoriesTab";
import { AdminSellersTab } from "@/components/dashboard/AdminSellersTab";
import { AdminSettingsTab } from "@/components/dashboard/AdminSettingsTab";
import { SellerChatTab } from "@/components/dashboard/SellerChatTab";
import { SellerOrdersTab } from "@/components/dashboard/SellerOrdersTab";
import { SellerProductsTab } from "@/components/dashboard/SellerProductsTab";
import { api } from "@/lib/api";
import { Order } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

type DashboardTab =
  | "orders"
  | "products"
  | "categories"
  | "chat"
  | "analytics"
  | "sellers"
  | "settings"
  | "account";

export default function DashboardPage() {
  const router = useRouter();
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const notifications = useAppStore((s) => s.notifications);
  const siteSettings = useAppStore((s) => s.siteSettings);
  const logout = useAppStore((s) => s.logout);

  const [activeTab, setActiveTab] = useState<DashboardTab>("orders");
  const [newOrdersCount, setNewOrdersCount] = useState(0);

  // Strict RBAC route protection: redirect unauthenticated or CUSTOMER users to homepage
  useEffect(() => {
    if (!hasHydrated) return;
    if (!user || user.role === "CUSTOMER") {
      router.replace("/");
    }
  }, [hasHydrated, user, router]);

  useEffect(() => {
    if (!accessToken || !user || user.role === "CUSTOMER") return;
    void api
      .get<Order[]>("/orders/seller", { params: { status: "NEW" } })
      .then((res) => setNewOrdersCount(res.data.length))
      .catch(() => {});
  }, [accessToken, user, notifications.length, activeTab]);

  if (!hasHydrated || !user || user.role === "CUSTOMER") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" />
      </div>
    );
  }

  const isSuperAdmin = user.role === "SUPERADMIN";
  const unreadChatCount = notifications.filter(
    (n) => !n.is_read && n.type === "CHAT_MESSAGE"
  ).length;
  const brandName =
    siteSettings?.extra_links?.brand_name?.trim() || "QurtMarket";

  const sellerNav: {
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: "orders",
      label: "Buyurtmalar",
      icon: <ShoppingCart className="h-4 w-4" />,
      badge: newOrdersCount,
    },
    {
      id: "products",
      label: "Mahsulotlar",
      icon: <Package className="h-4 w-4" />,
    },
    {
      id: "categories",
      label: "Kategoriyalar",
      icon: <FolderTree className="h-4 w-4" />,
    },
    {
      id: "chat",
      label: "Mijozlar chati",
      icon: <MessageCircle className="h-4 w-4" />,
      badge: unreadChatCount,
    },
    {
      id: "account",
      label: "Akkaunt / Parol",
      icon: <UserCog className="h-4 w-4" />,
    },
  ];

  const adminNav: {
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    ...sellerNav,
    {
      id: "analytics",
      label: "Analitika",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "sellers",
      label: "Sotuvchilar",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Sayt sozlamalari",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const navItems = isSuperAdmin ? adminNav : sellerNav;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-gray-200 bg-white md:w-64 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">
              <Store className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[#1F2026]">
                {isSuperAdmin ? `${brandName} Admin` : user.shop_name || user.full_name}
              </p>
              <p className="text-[11px] font-medium text-[#7E818C]">
                {user.phone}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 md:flex-col">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                activeTab === item.id
                  ? "bg-brand text-white shadow-sm"
                  : "text-[#4D5059] hover:bg-surface-muted"
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold ${
                    activeTab === item.id
                      ? "bg-white text-brand"
                      : "bg-[#FF3B30] text-white"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="hidden space-y-2 border-t border-gray-100 p-4 md:block">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-bold text-[#1F2026] hover:bg-gray-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Do&apos;konga qaytish</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              router.replace("/");
            }}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Chiqish</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8">
        {/* Mobile Back/Logout Bar */}
        <div className="mb-4 flex items-center justify-between md:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Do&apos;kon
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              router.replace("/");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            Chiqish
          </button>
        </div>

        {activeTab === "orders" && <SellerOrdersTab />}
        {activeTab === "products" && <SellerProductsTab />}
        {activeTab === "categories" && (
          <AdminCategoriesTab canManageExisting={isSuperAdmin} />
        )}
        {activeTab === "chat" && <SellerChatTab />}
        {activeTab === "account" && <AccountProfileCard />}
        {isSuperAdmin && activeTab === "analytics" && <AdminAnalyticsTab />}
        {isSuperAdmin && activeTab === "sellers" && <AdminSellersTab />}
        {isSuperAdmin && activeTab === "settings" && <AdminSettingsTab />}
      </div>
    </div>
  );
}
