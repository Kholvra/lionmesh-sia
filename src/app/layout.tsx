import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Lionmesh SIA",
  description: "Sistem Informasi Akuntansi berbasis Next.js dan Supabase.",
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
      </body>
    </html>
  );
}
