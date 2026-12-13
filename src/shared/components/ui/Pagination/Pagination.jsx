import { forwardRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Pagination component using shared design tokens.
 */
const Pagination = forwardRef(function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  itemsPerPage = 10,
  onPageChange,
  itemLabel = "items",
  showPageSizeSelector = false,
  pageSizeOptions = [10, 25, 50, 100],
  className = "",
  ...props
}, ref) {
  if (totalPages <= 1) return null;

  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);

    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  const pageNumbers = getPageNumbers();

  // Filter out props that should not be passed to the DOM element
  const { buttonClassName, activeClassName, inactiveClassName, ...domProps } = props;
  const pageButtonClass = (...extra) =>
    ["cg-pagination__btn", buttonClassName, ...extra].filter(Boolean).join(" ");

  return (
    <div className={`cg-pagination ${className}`} ref={ref} role="navigation" aria-label="Pagination" {...domProps}>
      <div className="cg-pagination__info">
        Showing {startIndex + 1}–{endIndex} of {totalItems} {itemLabel}
      </div>

      <div className="cg-pagination__controls">
        <button
          type="button"
          className={pageButtonClass()}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={14} />
        </button>

        {pageNumbers[0] > 1 && (
          <>
            <button
              type="button"
              className={pageButtonClass()}
              onClick={() => onPageChange(1)}
              aria-label="First page"
            >
              1
            </button>
            {pageNumbers[0] > 2 && (
              <span className="cg-pagination__ellipsis" aria-hidden="true">…</span>
            )}
          </>
        )}

        {pageNumbers.map((page) => (
          <button
            key={page}
            type="button"
            className={pageButtonClass(
              page === currentPage ? "cg-pagination__btn--active" : "",
              page === currentPage ? activeClassName : inactiveClassName
            )}
            onClick={() => onPageChange(page)}
            aria-current={page === currentPage ? "page" : undefined}
            aria-label={`Page ${page}`}
          >
            {page}
          </button>
        ))}

        {pageNumbers[pageNumbers.length - 1] < totalPages && (
          <>
            {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
              <span className="cg-pagination__ellipsis" aria-hidden="true">…</span>
            )}
            <button
              type="button"
              className={pageButtonClass()}
              onClick={() => onPageChange(totalPages)}
              aria-label="Last page"
            >
              {totalPages}
            </button>
          </>
        )}

        <button
          type="button"
          className={pageButtonClass()}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      {showPageSizeSelector && (
        <div className="cg-pagination__page-size">
          <label htmlFor="page-size-select" className="cg-pagination__page-size-label">
            Per page:
          </label>
          <select
            id="page-size-select"
            className="cg-pagination__page-size-select"
            value={itemsPerPage}
            onChange={(e) => onPageChange(1, Number(e.target.value))}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
});

Pagination.displayName = "Pagination";

export default Pagination;