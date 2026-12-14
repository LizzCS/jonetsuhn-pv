import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, Marcellus } from "next/font/google";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import ChatWidget from "@/components/ChatWidget";

import "./globals.css";
import AppBar from "@/components/AppBar";
import Footer from "@/components/Footer";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const marcellus = Marcellus({
  subsets: ["latin", "latin-ext"], // latin-ext trae la "ō" de Jōnetsu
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
    // data-scroll-behavior: el scroll suave del CSS solo aplica dentro de una
    // página; al cambiar de página Next sube al inicio de golpe (Next 16)
    <html lang="es" data-scroll-behavior="smooth">
      <body
        className={`${inter.variable} ${marcellus.variable} font-sans antialiased`}
      >
        <AppRouterCacheProvider>
          <Suspense fallback={null}>
            <AppBar />
          </Suspense>

          {children}

          <Footer />
          {/* Lee la ruta para no mostrarse en el panel */}
          <Suspense fallback={null}>
            <ChatWidget />
          </Suspense>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
