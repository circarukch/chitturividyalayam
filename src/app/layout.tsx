import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Telugu } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const notoSans = Noto_Sans({ variable: "--font-noto-sans", subsets: ["latin"] });
const notoTelugu = Noto_Sans_Telugu({ variable: "--font-noto-telugu", subsets: ["telugu"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Chitturi Vidyalayam", template: "%s | Chitturi Vidyalayam" },
  description: "Chitturi Vidyalayam student portal.",
  applicationName: "Chitturi Vidyalayam",
  appleWebApp: { capable: true, title: "Vidyalayam", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#1e2124" },
    { color: "#2f5f8a" },
  ],
};

/** Runs before the page paints, so a saved Light or Dark choice never flashes the other theme. */
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${notoSans.variable} ${notoTelugu.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
