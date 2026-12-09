import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Telugu } from "next/font/google";
import { Header } from "@/components/Header";
import { getDictionary } from "@/lib/i18n/server";
import "./globals.css";

const notoSans = Noto_Sans({ variable: "--font-noto-sans", subsets: ["latin"] });
const notoTelugu = Noto_Sans_Telugu({ variable: "--font-noto-telugu", subsets: ["telugu"] });

export const metadata: Metadata = {
  title: { default: "Chitturi Vidyalayam", template: "%s | Chitturi Vidyalayam" },
  description:
    "Class 8 CBSE NCERT lessons explained step by step in English and Telugu, with a personal test for every student.",
  applicationName: "Chitturi Vidyalayam",
  appleWebApp: { capable: true, title: "Vidyalayam", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f766e",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang, t } = await getDictionary();
  return (
    <html lang={lang} className={`${notoSans.variable} ${notoTelugu.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-10">{children}</main>
        <footer className="border-t border-slate-200 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-sm text-slate-500">
          © {new Date().getFullYear()} {t.footer}
        </footer>
      </body>
    </html>
  );
}
