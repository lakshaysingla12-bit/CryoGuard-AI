import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";

/**
 * Reusable searchable autocomplete dropdown selector.
 */
export default function SearchableSelect({
  options = [],
  value = "",
  getOptionId = (opt) => opt?.id || "",
  getOptionLabel = (opt) => opt?.label || opt?.name || "",
  getOptionHaystack = (opt) => getOptionLabel(opt),
  renderOption,
  renderSelectedMeta,
  onSelect,
  placeholder = "Search...",
  emptyMessage = "No matching results found.",
  ariaLabel = "Search options",
  error = "",
}) {
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  const selectedOption = useMemo(
    () => options.find((opt) => getOptionId(opt) === value) || null,
    [options, value, getOptionId]
  );

  const [query, setQuery] = useState("");

  useEffect(() => {
    if (selectedOption && !isOpen) {
      setQuery(getOptionLabel(selectedOption));
    } else if (!value && !isOpen) {
      setQuery("");
    }
  }, [selectedOption, value, isOpen, getOptionLabel]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setQuery(selectedOption ? getOptionLabel(selectedOption) : "");
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [selectedOption, getOptionLabel]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selectedOption && query === getOptionLabel(selectedOption))) {
      return options;
    }
    return options.filter((opt) =>
      String(getOptionHaystack(opt) || "").toLowerCase().includes(q)
    );
  }, [options, query, selectedOption, getOptionLabel, getOptionHaystack]);

  const handleChoose = (option) => {
    setIsOpen(false);
    setQuery(getOptionLabel(option));
    onSelect?.(option);
  };

  const handleClear = () => {
    setQuery("");
    onSelect?.(null);
    setIsOpen(true);
  };

  return (
    <div ref={containerRef} className="position-relative">
      <div className="input-group">
        <span className="input-group-text">
          <Search size={14} aria-hidden="true" />
        </span>
        <input
          type="text"
          className={`form-control ${error ? "is-invalid" : ""}`}
          placeholder={placeholder}
          value={query}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-autocomplete="list"
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
            if (value) onSelect?.(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setIsOpen(false);
          }}
        />
        {(query || value) && (
          <button
            type="button"
            className="btn btn-outline-secondary"
            aria-label="Clear selection"
            onClick={handleClear}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {selectedOption && renderSelectedMeta?.(selectedOption)}

      {!selectedOption && error && (
        <div className="invalid-feedback d-block">{error}</div>
      )}

      {isOpen && (
        <div
          role="listbox"
          className="position-absolute start-0 end-0 mt-1 rounded shadow-lg overflow-auto"
          style={{
            zIndex: 1060,
            maxHeight: "220px",
            background: "var(--cg-bg-card, #0f172a)",
            border: "1px solid var(--cg-info-border, rgba(56, 189, 248, 0.35))",
          }}
        >
          {filteredOptions.length === 0 ? (
            <div className="p-3 small text-secondary text-center">
              {emptyMessage}
            </div>
          ) : (
            filteredOptions.map((option) => {
              const id = getOptionId(option);
              const isSelected = id === value;
              return (
                <button
                  key={id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="w-100 text-start btn btn-sm border-0 rounded-0 px-3 py-2"
                  style={{
                    background: isSelected ? "var(--cg-active-tab-bg, rgba(56, 189, 248, 0.18))" : "transparent",
                    color: "var(--cg-text-main, #f1f5f9)",
                    borderBottom: "1px solid var(--cg-border, rgba(30, 41, 59, 0.8))",
                  }}
                  onClick={() => handleChoose(option)}
                >
                  {renderOption ? renderOption(option, isSelected) : getOptionLabel(option)}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
