import type { Metadata } from "next";
import "./globals.css";
import CompanyLogo from "@/components/shared/CompanyLogo";
import { LanguageProvider } from "@/lib/i18n/context";
import { IndustryProvider } from "@/lib/industry";
import SettingsIcon from "@/components/shared/SettingsIcon";

export const metadata: Metadata = {
  title: "Predictive Maintenance Agent V2",
  description: "Interactive showcase for what Agentic AI can do in maintenance (Multi-Industry)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="min-h-screen flex flex-col bg-[var(--background-secondary)] text-[var(--text-primary)]">
        <LanguageProvider>
          <IndustryProvider>
            <header className="sticky top-0 z-10 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-white border-b border-[var(--border)] shadow-sm">
              <SettingsIcon />
              <CompanyLogo />
            </header>
            <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
              {children}
            </main>
          </IndustryProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
