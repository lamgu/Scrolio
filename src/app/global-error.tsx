"use client";

import { useEffect } from "react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Scrolio Global Error]", error);
  }, [error]);

  return (
    <html lang="id">
      <body className="m-0 bg-[#FFFFFF] text-[#29283D] font-sans antialiased">
        <div className="relative min-h-[100svh] w-full overflow-hidden flex flex-col">
          <main className="relative z-10 flex-1 max-w-xl mx-auto px-6 flex flex-col items-center justify-center text-center pb-44">
            <span className="font-extrabold text-[84px] sm:text-[112px] leading-none tracking-tight text-[#FF826E] select-none">
              500
            </span>
            <h1 className="font-extrabold text-2xl sm:text-3xl text-[#29283D] mt-2">
              Terjadi Kesalahan Sistem
            </h1>
            <p className="text-sm sm:text-base text-[#66657A] max-w-md mt-2.5 leading-relaxed">
              Ada kendala sementara saat memuat aplikasi. Silakan coba muat ulang.
            </p>
            <div className="mt-7 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => reset()}
                className="px-6 py-3 rounded-[16px] bg-[#6258D9] text-white font-extrabold text-sm border-b-4 border-[#4A41B8] cursor-pointer"
              >
                Coba Lagi
              </button>
              <a
                href="/"
                className="px-5 py-3 rounded-[16px] border border-[#E5E7EB] bg-white text-[#29283D] font-bold text-sm no-underline"
              >
                Beranda
              </a>
            </div>
          </main>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-[58%] -translate-x-1/2 translate-y-[35%] z-0 select-none"
          >
            <img
              src="/images/Bibi_404.svg"
              alt=""
              width={143}
              height={92}
              className="w-[270px] sm:w-[360px] lg:w-[420px] h-auto block -scale-x-100"
            />
          </div>
        </div>
      </body>
    </html>
  );
}
