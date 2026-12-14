import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

import { AppInitializer } from "@/components/AppInitializer";
import { AuthModal } from "@/components/AuthModal";
import { StorefrontShell } from "@/components/StorefrontShell";

import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "MyQurt — Tabiiy mahsulotlar va qulay xaridlar",
  description:
    "Samarqandning sara qurtlari va kerakli mahsulotlar — to'g'ridan-to'g'ri buyurtma va jonli chat.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz">
      <body className={`${jakarta.className} flex min-h-screen flex-col`}>
        <AppInitializer />
        <StorefrontShell>{children}</StorefrontShell>
        <AuthModal />
      </body>
    </html>
  );
}
