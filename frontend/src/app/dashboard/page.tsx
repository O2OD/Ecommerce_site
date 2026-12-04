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
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AdminAnalyticsTab } from "@/components/dashboard/AdminAnalyticsTab";
import { AdminCategoriesTab } from "@/components/dashboard/AdminCategoriesTab";
import { AdminSellersTab } from "@/components/dashboard/AdminSellersTab";
import { AdminSettingsTab } from "@/components/dashboard/AdminSettingsTab";
import { SellerChatTab } from "@/components/dashboard/SellerChatTab";
import { SellerOrdersTab } from "@/components/dashboard/SellerOrdersTab";
import { SellerProductsTab } from "@/components/dashboard/SellerProductsTab";
import { useAppStore } from "@/store/useAppStore";

type AdminTab = "analytics" | "sellers" | "categories" | "settings";
type SellerTab = "products" | "orders" | "chat";

export default function DashboardPage() {
  const router = useRouter();
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const user = useAppStore((s) => s.user);
  const logout = useAppStore((s) => s.logout);

  const [adminTab, setAdminTab] = useState<AdminTab>("analytics");
  const [sellerTab, setSellerTab] = useState<SellerTab>("orders");

  // Strict RBAC route protection: redirect unauthenticated or CUSTOMER users to homepage
  useEffect(() => {
    if (!hasHydrated) return;
    if (!user || user.role === "CUSTOMER") {
      router.replace("/");
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user || user.role === "CUSTOMER") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" />
      </div>
    );
  }

  const isSuperAdmin = user.role === "SUPERADMIN";

  const adminNav: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    {
      id: "analytics",
      label: "Analytics & Orders",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "sellers",
      label: "Sellers",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "categories",
      label: "Categories",
      icon: <FolderTree className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Site Settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const sellerNav: { id: SellerTab; label: string; icon: React.ReactNode }[] = [
    {
      id: "orders",
      label: "Orders",
      icon: <ShoppingCart className="h-4 w-4" />,
    },
    {
      id: "products",
      label: "Products",
      icon: <Package className="h-4 w-4" />,
    },
    {
      id: "chat",
      label: "Customer Chat",
      icon: <MessageCircle className="h-4 w-4" />,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-gray-200 bg-white md:w-64 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#1F2026]">
                {isSuperAdmin ? "SuperAdmin" : user.shop_name || "Seller"}
              </p>
              <p className="text-[11px] font-medium text-[#7E818C]">
                {user.phone}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 md:flex-col">
          {isSuperAdmin
            ? adminNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminTab(item.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    adminTab === item.id
                      ? "bg-brand text-white shadow-sm"
                      : "text-[#4D5059] hover:bg-surface-muted"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))
            : sellerNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSellerTab(item.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    sellerTab === item.id
                      ? "bg-brand text-white shadow-sm"
                      : "text-[#4D5059] hover:bg-surface-muted"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
        </nav>

        <div className="hidden space-y-2 border-t border-gray-100 p-4 md:block">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-bold text-[#1F2026] hover:bg-gray-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Storefront</span>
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
            <span>Log out</span>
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
            Storefront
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
            Log out
          </button>
        </div>

        {isSuperAdmin ? (
          <>
            {adminTab === "analytics" && <AdminAnalyticsTab />}
            {adminTab === "sellers" && <AdminSellersTab />}
            {adminTab === "categories" && <AdminCategoriesTab />}
            {adminTab === "settings" && <AdminSettingsTab />}
          </>
        ) : (
          <>
            {sellerTab === "orders" && <SellerOrdersTab />}
            {sellerTab === "products" && <SellerProductsTab />}
            {sellerTab === "chat" && <SellerChatTab />}
          </>
        )}
      </div>
    </div>
  );
}
