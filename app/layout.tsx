import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "سند | مساعد شكاوى الاتصالات",
    template: "%s | سند",
  },
  description: "وثّق مشاكل الإنترنت، تابع شكاوى مقدم الخدمة، وجهّز ملف أدلتك محليًا.",
  applicationName: "سند",
  openGraph: {
    type: "website",
    locale: "ar_EG",
    siteName: "سند",
    title: "سند | مساعد شكاوى الاتصالات",
    description: "وثّق مشاكل الإنترنت، تابع شكاوى مقدم الخدمة، وجهّز ملف أدلتك محليًا.",
  },
  twitter: {
    card: "summary_large_image",
    title: "سند | مساعد شكاوى الاتصالات",
    description: "وثّق مشاكل الإنترنت، تابع شكاوى مقدم الخدمة، وجهّز ملف أدلتك محليًا.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: [{ url: "/sanad-mark.svg", type: "image/svg+xml" }],
  },
};
export const viewport: Viewport = { themeColor: "#0b121b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
