import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SIAP — Sistem Informasi Akuntansi Prima",
    template: "%s | SIAP",
  },
  description: "SIAP — Sistem Informasi Akuntansi Prima.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html className={`${inter.variable} [scrollbar-gutter:stable]`} lang="id">
      <body className="m-0 min-h-screen bg-[var(--bg-app)] font-sans text-[length:var(--font-size-body)] leading-[var(--line-height-body)] text-[color:var(--text-primary)]">
        {children}
        <Toaster
          position="bottom-right"
          richColors
          style={
            {
              "--normal-bg": "var(--bg-surface)",
              "--normal-border": "var(--border-subtle)",
              "--normal-text": "var(--text-primary)",
              "--error-bg": "var(--status-danger-bg)",
              "--error-border": "var(--border-subtle)",
              "--error-text": "var(--status-danger-text)",
            } as React.CSSProperties
          }
        />
      </body>
    </html>
  );
}
