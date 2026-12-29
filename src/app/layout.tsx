import { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, Nunito, Onest, Red_Hat_Mono } from "next/font/google";
import { WaveTransitionProvider } from "@/components/shared/WaveTransitionProvider";
import { LanguageProvider } from "@/components/shared/LanguageProvider";
import { GlobalTutorialProvider } from "@/components/shared/GlobalTutorialProvider";
import { getServerLanguage } from "@/lib/i18n-server";
import "./globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const onest = Onest({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-onest",
  display: "swap",
});

const redHatMono = Red_Hat_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-red-hat-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Scrolio — Don't Just Scroll. Think.",
  description:
    "Platform pembelajaran Critical Thinking dan Public Speaking yang mengubah kebiasaan scrolling menjadi aktivitas berpikir yang bermakna.",
  icons: {
    icon: [
      {
        url: "/images/Logo_Scrolio._Minimaze.svg",
        type: "image/svg+xml",
      },
    ],
    shortcut: "/images/Logo_Scrolio._Minimaze.svg",
    apple: "/images/Logo_Scrolio._Minimaze.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialLang = await getServerLanguage();

  return (
    <html
      lang={initialLang}
      className={`${nunito.variable} ${inter.variable} ${onest.variable} ${redHatMono.variable}`}
    >
      <body className="bg-pure-white text-deep-charcoal font-body antialiased selection:bg-primary-soft selection:text-primary-indigo">
        <LanguageProvider initialLang={initialLang}>
          <WaveTransitionProvider>{children}</WaveTransitionProvider>
          <Suspense fallback={null}>
            <GlobalTutorialProvider />
          </Suspense>
        </LanguageProvider>
      </body>
    </html>
  );
}
