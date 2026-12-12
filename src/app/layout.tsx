import type { Metadata } from "next";
import { Geist_Mono, Inter, Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import Providers from "./providers";
import { LocaleHtmlLang } from "@/components/common/LocaleHtmlLang";

// Inter for Latin text, Noto Sans JP for Japanese (stopgap until 05 Design)
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Japanese glyphs come from Google's unicode-range files; only the Latin subset is preloaded
const notoSansJp = Noto_Sans_JP({
  variable: "--font-noto-jp",
  subsets: ["latin"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KabuCheck",
  description: "A clear stock verdict, explained.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${notoSansJp.variable} ${geistMono.variable} font-sans antialiased`}>
        <Providers>
          <LocaleHtmlLang />
          {children}
        </Providers>
      </body>
    </html>
  );
}
