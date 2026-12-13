import { useState, useRef, useEffect, Fragment } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Dropdown/Select component using shared design tokens.
 * Supports single and multi-select, searchable options, groups.
 */
export default function Dropdown({
  trigger,
  options = [],
  value,
  onChange,
  placeholder = "Select an option",
  searchable = false,
  multi = false,
  maxHeight = 300,
  className = "",
  disabled = false,
  clearable = false,
  optionRenderer,
  groupRenderer,
  closeOnSelect = !multi,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        isOpen &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const filteredOptions = options.filter((option) => {
    if (option.type === "group") return true;
    const label = option.label || option.value || "";
    return label.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const isSelected = (option) => {
    if (multi) {
      return Array.isArray(value) && value.includes(option.value);
    }
    return value === option.value;
  };

  const handleOptionClick = (option, event) => {
    event.stopPropagation();
    if (multi) {
      const newValue = isSelected(option)
        ? value.filter((v) => v !== option.value)
        : [...(value || []), option.value];
      onChange?.(newValue);
    } else {
      onChange?.(option.value);
      if (closeOnSelect) {
        setIsOpen(false);
        setSearchQuery("");
      }
    }
  };

  const handleClear = (event) => {
    event.stopPropagation();
    onChange?.(multi ? [] : "");
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  const dropdownContent = (
    <div
      ref={dropdownRef}
      className={`cg-dropdown ${isOpen ? "cg-dropdown--open" : ""} ${className}`}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`cg-dropdown__trigger${isOpen ? " cg-dropdown__trigger--open" : ""}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="cg-dropdown__trigger-content">
          {typeof trigger === "function" ? trigger({ value, placeholder, isSelected: Boolean(value) }) : (
            <>
              {value ? (
                multi
                  ? (Array.isArray(value) ? value : []).map((v) => {
                      const opt = options.find((o) => o.value === v);
                      return opt ? opt.label : v;
                    }).join(", ")
                  : (options.find((o) => o.value === value)?.label || value)
              ) : (
                <span className="cg-dropdown__placeholder">{placeholder}</span>
              )}
            </>
          )}
        </span>
        {clearable && value && (
          <button
            type="button"
            className="cg-dropdown__clear"
            onClick={handleClear}
            aria-label="Clear selection"
          >
            <ChevronDown size={14} />
          </button>
        )}
        <ChevronDown
          size={16}
          className={`cg-dropdown__chevron${isOpen ? " cg-dropdown__chevron--open" : ""}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="cg-dropdown__panel" style={{ maxHeight }}>
          {searchable && (
            <div className="cg-dropdown__search">
              <Search size={14} className="cg-dropdown__search-icon" aria-hidden="true" />
              <input
                type="text"
                className="cg-dropdown__search-input"
                placeholder="Search options..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>
          )}
          <div className="cg-dropdown__options" role="listbox">
            {filteredOptions.length === 0 ? (
              <div className="cg-dropdown__empty">No options match your search</div>
            ) : (
              filteredOptions.map((option, index) => {
                if (option.type === "group") {
                  return (
                    <div key={`group-${index}`} className="cg-dropdown__group">
                      {groupRenderer ? groupRenderer(option) : option.label}
                    </div>
                  );
                }
                const selected = isSelected(option);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`cg-dropdown__option${selected ? " cg-dropdown__option--selected" : ""}${option.disabled ? " cg-dropdown__option--disabled" : ""}`}
                    onClick={(e) => !option.disabled && handleOptionClick(option, e)}
                    disabled={option.disabled}
                  >
                    {optionRenderer ? optionRenderer(option, { selected }) : (
                      <>
                        <span className="cg-dropdown__option-label">{option.label}</span>
                        {selected && <Check size={14} className="cg-dropdown__option-check" aria-hidden="true" />}
                      </>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(dropdownContent, document.body);
  }

  return <Fragment>{dropdownContent}</Fragment>;
}