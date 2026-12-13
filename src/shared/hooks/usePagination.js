import { useEffect, useMemo, useState } from "react";

export function paginateItems(items = [], page = 1, pageSize = 15) {
  const list = Array.isArray(items) ? items : [];
  const size = Math.max(1, Number(pageSize) || 15);
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIndex = (safePage - 1) * size;
  const endIndex = Math.min(startIndex + size, totalItems);

  return {
    pageItems: list.slice(startIndex, endIndex),
    currentPage: safePage,
    totalPages,
    totalItems,
    pageSize: size,
    startIndex,
    endIndex,
  };
}

/**
 * Client-side pagination state hook. Automatically resets to page 1 when resetKey changes.
 */
export function usePagination(items = [], { pageSize = 15, resetKey } = {}) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const result = useMemo(
    () => paginateItems(items, page, pageSize),
    [items, page, pageSize]
  );

  useEffect(() => {
    if (page !== result.currentPage) {
      setPage(result.currentPage);
    }
  }, [page, result.currentPage]);

  return {
    ...result,
    setPage,
    nextPage: () => setPage((p) => Math.min(result.totalPages, p + 1)),
    prevPage: () => setPage((p) => Math.max(1, p - 1)),
  };
}
