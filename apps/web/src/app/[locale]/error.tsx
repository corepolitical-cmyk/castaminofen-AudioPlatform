"use client";

import { usePathname } from "next/navigation";

export default function LocaleError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const fa = pathname === "/fa" || pathname.startsWith("/fa/");
  return (
    <main className="listener-page" role="alert">
      <section className="listener-empty">
        <h1>{fa ? "بارگذاری محتوا ناموفق بود" : "Unable to load content"}</h1>
        <p>
          {fa
            ? "ارتباط با سرویس کاتالوگ برقرار نشد. لطفاً اتصال را بررسی و دوباره تلاش کنید."
            : "The catalog service could not be reached. Check your connection and try again."}
        </p>
        <button
          type="button"
          className="listener-action"
          onClick={() => reset()}
        >
          {fa ? "تلاش دوباره" : "Try again"}
        </button>
      </section>
    </main>
  );
}
