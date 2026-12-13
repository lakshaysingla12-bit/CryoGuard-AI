import { forwardRef } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Table component using shared design tokens.
 * Supports sorting, row selection, and custom cell rendering.
 */
const Table = forwardRef(function Table({
  columns = [],
  data = [],
  keyField = "id",
  sortable = true,
  selectable = false,
  onRowClick,
  onSelectionChange,
  selectedRows = [],
  emptyMessage = "No data available",
  loading = false,
  className = "",
  ...props
}, ref) {
  const [sortConfig, setSortConfig] = React.useState({ key: null, direction: "asc" });

  const handleSort = (key) => {
    if (!sortable) return;
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  const sortedData = React.useMemo(() => {
    if (!sortConfig.key) return data;
    return [...data].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      if (aVal === bVal) return 0;
      const direction = sortConfig.direction === "asc" ? 1 : -1;
      return aVal > bVal ? direction : -direction;
    });
  }, [data, sortConfig]);

  const isSelected = (row) => selectedRows.some((sel) => sel[keyField] === row[keyField]);
  const isAllSelected = data.length > 0 && data.every((row) => isSelected(row));

  const handleSelectAll = () => {
    if (isAllSelected) {
      onSelectionChange?.([]);
    } else {
      onSelectionChange?.(data);
    }
  };

  const handleRowSelect = (row, event) => {
    event.stopPropagation();
    const newSelection = isSelected(row)
      ? selectedRows.filter((sel) => sel[keyField] !== row[keyField])
      : [...selectedRows, row];
    onSelectionChange?.(newSelection);
  };

  if (loading) {
    return (
      <div className="cg-table-wrapper">
        <div className="cg-table__loading">Loading...</div>
      </div>
    );
  }

  return (
    <div className={`cg-table-wrapper ${className}`} ref={ref} {...props}>
      <div className="cg-table__scroll">
        <table className="cg-table">
          <thead>
            <tr>
              {selectable && (
                <th className="cg-table__th cg-table__th--checkbox" style={{ width: 48 }}>
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleSelectAll}
                    aria-label="Select all rows"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="cg-table__th"
                  style={{ width: col.width, textAlign: col.align }}
                  onClick={() => col.sortable !== false && handleSort(col.key)}
                  scope="col"
                >
                  <div className="cg-table__th-content">
                    <span>{col.header}</span>
                    {sortable && col.sortable !== false && sortConfig.key === col.key && (
                      <span className="cg-table__sort-icon" aria-hidden="true">
                        {sortConfig.direction === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </span>
                    )}
                  </div>
                </th>
              ))}
              {onRowClick && !selectable && (
                <th className="cg-table__th cg-table__th--actions" style={{ width: 48 }} />
              )}
            </tr>
          </thead>
          <tbody>
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0) + (onRowClick && !selectable ? 1 : 0)} className="cg-table__empty">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sortedData.map((row) => (
                <tr
                  key={row[keyField]}
                  className={`cg-table__row${onRowClick ? " cg-table__row--clickable" : ""}${isSelected(row) ? " cg-table__row--selected" : ""}`}
                  onClick={() => onRowClick?.(row)}
                >
                  {selectable && (
                    <td className="cg-table__td cg-table__td--checkbox">
                      <input
                        type="checkbox"
                        checked={isSelected(row)}
                        onChange={(e) => handleRowSelect(row, e)}
                        aria-label={`Select row ${row[keyField]}`}
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={col.key} className="cg-table__td" style={{ textAlign: col.align }}>
                      {col.render ? col.render(row[col.key], row) : row[col.key]}
                    </td>
                  ))}
                  {onRowClick && !selectable && (
                    <td className="cg-table__td cg-table__td--actions" />
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
});

Table.displayName = "Table";

export default Table;