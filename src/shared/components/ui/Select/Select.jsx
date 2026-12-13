import { forwardRef, useId } from "react";
import { ChevronDown } from "lucide-react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Select component using shared design tokens.
 */
const Select = forwardRef(function Select({
  label,
  error,
  helperText,
  options = [],
  placeholder = "Select an option",
  className = "",
  id: providedId,
  fullWidth = true,
  ...props
}, ref) {
  const generatedId = useId();
  const id = providedId || generatedId;
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;
  const hasError = Boolean(error);
  const describedBy = [hasError && errorId, helperText && helperId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`cg-field${fullWidth ? " cg-field--full-width" : ""} ${className}`}>
      {label && (
        <label htmlFor={id} className="cg-field__label">
          {label}
        </label>
      )}
      <div className="cg-field__input-wrapper cg-field__input-wrapper--select">
        <select
          ref={ref}
          id={id}
          className={`cg-field__select${hasError ? " cg-field__input--error" : ""}`}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="cg-field__select-icon" aria-hidden="true" />
      </div>
      {hasError && (
        <span id={errorId} className="cg-field__error" role="alert">
          {error}
        </span>
      )}
      {helperText && !hasError && (
        <span id={helperId} className="cg-field__helper">
          {helperText}
        </span>
      )}
    </div>
  );
});

Select.displayName = "Select";

export default Select;