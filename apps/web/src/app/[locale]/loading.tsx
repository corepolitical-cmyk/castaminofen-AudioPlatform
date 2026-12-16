"use client";

import { usePathname } from "next/navigation";

export default function LocaleLoading() {
  const pathname = usePathname();
  const fa = pathname === "/fa" || pathname.startsWith("/fa/");

  return (
    <main className="listener-page" aria-busy="true" aria-live="polite">
      <p className="listener-muted" role="status">
        {fa ? "در حال بارگذاری محتوا…" : "Loading content…"}
      </p>
      <div className="media-rail" aria-hidden="true">
        <span className="ui-skeleton card-skeleton" />
        <span className="ui-skeleton card-skeleton" />
        <span className="ui-skeleton card-skeleton" />
      </div>
    </main>
  );
}
