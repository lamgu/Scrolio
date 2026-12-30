import { Suspense } from "react";
import type { Metadata } from "next";
import { WaveTransitionProvider } from "@/components/shared/WaveTransitionProvider";
import { LanguageProvider } from "@/components/shared/LanguageProvider";
import { GlobalTutorialProvider } from "@/components/shared/GlobalTutorialProvider";
import { getServerLanguage } from "@/lib/i18n-server";
import "./globals.css";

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
    <html lang={initialLang} data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Nunito:wght@700;800&family=Onest:wght@500;600;700;800&family=Red+Hat+Mono:wght@500;600&display=swap"
        />
      </head>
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
