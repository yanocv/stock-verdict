import { Geist_Mono, Inter, Noto_Sans_JP } from 'next/font/google';

// Inter for Latin text, Noto Sans JP for Japanese (stopgap until 05 Design)
const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

// Japanese glyphs come from Google's unicode-range files; only the Latin subset is preloaded
const notoSansJp = Noto_Sans_JP({
  variable: '--font-noto-jp',
  subsets: ['latin'],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

/** Font variables and base classes for <body>; shared by the root layout and global-error */
export const bodyClassName = `${inter.variable} ${notoSansJp.variable} ${geistMono.variable} font-sans antialiased`;
