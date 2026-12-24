import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import { bodyClassName } from "./fonts";
import { LocaleHtmlLang } from "@/components/common/LocaleHtmlLang";
import { SiteHeader } from "@/components/common/SiteHeader";
import { SiteFooter } from "@/components/common/SiteFooter";
import { LoadingBar } from "@/components/common/ProgressBar";
import { Toaster } from "@/components/common/Toaster";
import { THEME_SCRIPT } from "@/constants/theme";

// Page titles are English for now: the language is chosen in the browser, the server doesn't know it
export const metadata: Metadata = {
  title: { default: "KabuCheck", template: "%s | KabuCheck" },
  description: "A clear stock verdict, explained.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets the .dark class and data-theme-choice before React hydrates (this element only)
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${bodyClassName} flex min-h-screen flex-col`}>
        <Providers>
          <LocaleHtmlLang />
          {/* Header, loading bar and footer stay while pages change (05 Design §5) */}
          <SiteHeader />
          <LoadingBar />
          <main className="flex flex-1 flex-col">{children}</main>
          <SiteFooter />
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
