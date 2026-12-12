import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import { bodyClassName } from "./fonts";
import { LocaleHtmlLang } from "@/components/common/LocaleHtmlLang";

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
      <body className={bodyClassName}>
        <Providers>
          <LocaleHtmlLang />
          {children}
        </Providers>
      </body>
    </html>
  );
}
