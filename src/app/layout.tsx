import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import { bodyClassName } from "./fonts";
import { LocaleHtmlLang } from "@/components/common/LocaleHtmlLang";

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
