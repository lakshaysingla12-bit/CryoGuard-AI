import { forwardRef, useId } from "react";
import { Search, X } from "lucide-react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Search Input component using shared design tokens.
 */
const SearchInput = forwardRef(function SearchInput({
  placeholder = "Search...",
  value = "",
  onChange,
  onClear,
  onSearch,
  className = "",
  inputClassName = "",
  ariaLabel,
  id: providedId,
  disabled = false,
  loading = false,
  showClearButton = true,
  showClear,
  ...props
}, ref) {
  const generatedId = useId();
  const id = providedId || generatedId;
  const hasValue = value.length > 0;
  const clearEnabled = showClear ?? showClearButton;

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.("");
    onClear?.();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      onSearch?.(value);
    }
  };

  return (
    <div className={`cg-search-field ${className}`}>
      <Search size={16} className="cg-search-field__icon" aria-hidden="true" />
      <input
        ref={ref}
        id={id}
        type="search"
        className={`cg-search-field__input ${inputClassName}`.trim()}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-busy={loading}
        {...props}
      />
      {clearEnabled && hasValue && !disabled && (
        <button
          type="button"
          className="cg-search-field__clear"
          onClick={handleClear}
          aria-label="Clear search"
        >
          <X size={14} strokeWidth={2} />
        </button>
      )}
      {loading && (
        <span className="cg-search-field__spinner" aria-hidden="true" />
      )}
    </div>
  );
});

SearchInput.displayName = "SearchInput";

export default SearchInput;