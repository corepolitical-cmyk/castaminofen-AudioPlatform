"use client";

import { Search } from "lucide-react";

export function HeaderSearch({
  locale,
  className,
  id = "global-search",
}: {
  locale: "en" | "fa";
  className?: string;
  id?: string;
}) {
  const fa = locale === "fa";
  return (
    <form
      className={className ?? "header-search"}
      action={`/${locale}/search`}
      role="search"
    >
      <label className="visually-hidden" htmlFor={id}>
        {fa ? "جستجو" : "Search"}
      </label>
      <input
        className="ui-input"
        id={id}
        name="q"
        type="search"
        placeholder={
          fa
            ? "جستجو در پادکست‌ها، قسمت‌ها، کاربران و گروه‌ها…"
            : "Search podcasts, episodes, people & groups…"
        }
      />
      <button
        className="card-action"
        type="submit"
        aria-label={fa ? "جستجو" : "Search"}
      >
        <Search size={15} />
      </button>
    </form>
  );
}
