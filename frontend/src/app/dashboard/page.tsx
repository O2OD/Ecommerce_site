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
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BrandLockup } from "@/components/BrandLogo";
import { AdminAnalyticsTab } from "@/components/dashboard/AdminAnalyticsTab";
import { AdminCategoriesTab } from "@/components/dashboard/AdminCategoriesTab";
import { AdminSellersTab } from "@/components/dashboard/AdminSellersTab";
import { AdminSettingsTab } from "@/components/dashboard/AdminSettingsTab";
import { SellerChatTab } from "@/components/dashboard/SellerChatTab";
import { SellerOrdersTab } from "@/components/dashboard/SellerOrdersTab";
import { SellerProductsTab } from "@/components/dashboard/SellerProductsTab";
import { api } from "@/lib/api";
import { ChatRoom, Order } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

type DashboardTab =
  | "orders"
  | "products"
  | "categories"
  | "chat"
  | "analytics"
  | "settings"
  | "sellers";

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
  const [unreadChatCount, setUnreadChatCount] = useState(0);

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
    void api
      .get<ChatRoom[]>("/chat/rooms")
      .then((res) => {
        const unread = res.data.reduce(
          (sum, r) => sum + (r.unread_count || 0),
          0
        );
        setUnreadChatCount(unread);
      })
      .catch(() => {});
  }, [accessToken, user, notifications.length, activeTab]);

  if (!hasHydrated || !user || user.role === "CUSTOMER") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F5]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" />
      </div>
    );
  }

  const isSuperAdmin = user.role === "SUPERADMIN";
  const brandName = siteSettings?.extra_links?.brand_name?.trim() || "MyQurt";

  const primaryNav: {
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeBlue?: boolean;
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
      label: "Xabarlar (Chat)",
      icon: <MessageCircle className="h-4 w-4" />,
      badge: unreadChatCount,
      badgeBlue: true,
    },
  ];

  const managementNav: {
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
  }[] = isSuperAdmin
    ? [
        {
          id: "analytics",
          label: "Statistika",
          icon: <BarChart3 className="h-4 w-4" />,
        },
        {
          id: "settings",
          label: "Sayt sozlamalari",
          icon: <Settings className="h-4 w-4" />,
        },
        {
          id: "sellers",
          label: "Sotuvchilar (ixtiyoriy)",
          icon: <Users className="h-4 w-4" />,
        },
      ]
    : [];

  const renderNavBtn = (item: {
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeBlue?: boolean;
  }) => (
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
              : item.badgeBlue
              ? "bg-[#0095F6] text-white"
              : "bg-amber-500 text-white"
          }`}
        >
          {item.badge}
        </span>
      )}
    </button>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-gray-200 bg-white md:w-64 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <BrandLockup
              logoUrl={siteSettings?.extra_links?.logo_url}
              brandName={brandName}
              size="sm"
              textClassName="text-sm font-extrabold text-[#18201E]"
            />
            <p className="mt-1 truncate text-[11px] font-medium text-[#7E818C]">
              {user.full_name} • {user.phone}
            </p>
          </div>
        </div>

        <div className="p-3">
          <p className="mb-1.5 hidden px-3 text-[10px] font-bold uppercase tracking-wider text-[#7E818C] md:block">
            Asosiy ishlar
          </p>
          <nav className="flex gap-1 overflow-x-auto md:flex-col">
            {primaryNav.map(renderNavBtn)}
          </nav>

          {managementNav.length > 0 && (
            <>
              <p className="mb-1.5 mt-5 hidden px-3 text-[10px] font-bold uppercase tracking-wider text-[#7E818C] md:block">
                Boshqaruv
              </p>
              <nav className="mt-1 flex gap-1 overflow-x-auto border-t border-gray-100 pt-2 md:mt-0 md:flex-col md:border-t-0 md:pt-0">
                {managementNav.map(renderNavBtn)}
              </nav>
            </>
          )}
        </div>

        <div className="hidden space-y-2 border-t border-gray-100 p-4 md:block">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-bold text-[#18201E] hover:bg-gray-50"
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

        {/* Quick Status Cards */}
        {activeTab !== "chat" && (
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className={`rounded-2xl border p-3.5 text-left transition ${
                activeTab === "orders"
                  ? "border-brand bg-brand-soft/60"
                  : "border-gray-100 bg-white hover:border-brand/40"
              }`}
            >
              <p className="text-[11px] font-semibold text-[#7E818C]">
                Yangi buyurtmalar
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#18201E]">
                {newOrdersCount}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className="rounded-2xl border border-gray-100 bg-white p-3.5 text-left transition hover:border-[#0095F6]/50"
            >
              <p className="text-[11px] font-semibold text-[#7E818C]">
                O&apos;qilmagan xabarlar
              </p>
              <p className="mt-1 flex items-center gap-2 text-xl font-extrabold text-[#18201E]">
                <span>{unreadChatCount}</span>
                {unreadChatCount > 0 && (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0095F6]" />
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("products")}
              className={`col-span-2 rounded-2xl border p-3.5 text-left transition sm:col-span-1 ${
                activeTab === "products"
                  ? "border-brand bg-brand-soft/60"
                  : "border-gray-100 bg-white hover:border-brand/40"
              }`}
            >
              <p className="text-[11px] font-semibold text-[#7E818C]">
                Tezkor o&apos;tish
              </p>
              <p className="mt-1 text-sm font-extrabold text-brand">
                Mahsulotlarni boshqarish →
              </p>
            </button>
          </div>
        )}

        {activeTab === "orders" && (
          <SellerOrdersTab onOpenChat={() => setActiveTab("chat")} />
        )}
        {activeTab === "products" && <SellerProductsTab />}
        {activeTab === "categories" && (
          <AdminCategoriesTab canManageExisting={isSuperAdmin} />
        )}
        {activeTab === "chat" && <SellerChatTab />}
        {isSuperAdmin && activeTab === "analytics" && <AdminAnalyticsTab />}
        {isSuperAdmin && activeTab === "sellers" && <AdminSellersTab />}
        {isSuperAdmin && activeTab === "settings" && <AdminSettingsTab />}
      </div>
    </div>
  );
}
