import { forwardRef, useId } from "react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Input component using shared design tokens.
 */
const Input = forwardRef(function Input({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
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
      <div className="cg-field__input-wrapper">
        {leftIcon && <span className="cg-field__icon cg-field__icon--left">{leftIcon}</span>}
        <input
          ref={ref}
          id={id}
          className={`cg-field__input${hasError ? " cg-field__input--error" : ""}`}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          {...props}
        />
        {rightIcon && <span className="cg-field__icon cg-field__icon--right">{rightIcon}</span>}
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

Input.displayName = "Input";

export default Input;