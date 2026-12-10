import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import InstallPrompt from "@/components/InstallPrompt";
import InviteRedeemer from "@/components/InviteRedeemer";
import Nav from "@/components/Nav";
import AuthProvider from "@/components/AuthProvider";
import PageTransition from "@/components/PageTransition";
import XpToast from "@/components/XpToast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Shuin",
  description: "Collect, rank and compete on the media you consume.",
  // When installed to an iPhone home screen: full screen, dark status bar.
  appleWebApp: { title: "Shuin", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0b0b10",
  // Draw under the notch / home bar; safe-area padding keeps content clear.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <Nav />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-8">
            {children}
          </main>
          {/* Reads the pathname, which some pages only know at request time. */}
          <Suspense fallback={null}>
            <InstallPrompt />
          </Suspense>
          <Suspense fallback={null}>
            <PageTransition />
          </Suspense>
          <XpToast />
          <InviteRedeemer />
        </AuthProvider>
      </body>
    </html>
  );
}
