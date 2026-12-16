import type { ReactNode } from "react";

export function DataTable({
  caption,
  columns,
  children,
  empty,
}: {
  caption: string;
  columns: string[];
  children: ReactNode;
  empty?: ReactNode;
}) {
  return (
    <div className="ui-table-wrap">
      <table className="ui-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty}
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  labelPrev,
  labelNext,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  labelPrev: string;
  labelNext: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return (
    <nav className="ui-pagination" aria-label="Pagination">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        {labelPrev}
      </button>
      <span>
        {page} / {pages}
      </span>
      <button
        type="button"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        {labelNext}
      </button>
    </nav>
  );
}
