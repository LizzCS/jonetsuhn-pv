import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, Marcellus } from "next/font/google";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import ChatWidget from "@/components/ChatWidget";

import "./globals.css";
import AppBar from "@/components/AppBar";
import Footer from "@/components/Footer";
import ChatbotButton from "@/components/ChatbotButton";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-marcellus",
});

export const metadata: Metadata = {
  title: "Jonetsu Japanese Kitchen",
  description: "Cocina japonesa por pedido en San Pedro Sula.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body
        className={`${inter.variable} ${marcellus.variable} font-sans antialiased`}
      >
        <AppRouterCacheProvider>
          <Suspense fallback={null}>
            <AppBar />
          </Suspense>

          {children}

          <Footer />
          <ChatWidget />
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
