import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Telugu } from "next/font/google";
import "./globals.css";

const notoSans = Noto_Sans({ variable: "--font-noto-sans", subsets: ["latin"] });
const notoTelugu = Noto_Sans_Telugu({ variable: "--font-noto-telugu", subsets: ["telugu"] });

export const metadata: Metadata = {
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
  themeColor: "#1e40af",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${notoSans.variable} ${notoTelugu.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
