import { forwardRef } from "react";
import "../../../../styles/sharedComponents.css";

/**
 * Reusable Button component using shared design tokens.
 * Supports multiple variants, sizes, and states.
 */
const Button = forwardRef(function Button({
  variant = "primary",
  size = "md",
  children,
  className = "",
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  type = "button",
  onClick,
  ...props
}, ref) {
  const baseClasses = "cg-btn";
  const variantClasses = `cg-btn--${variant}`;
  const sizeClasses = `cg-btn--${size}`;
  const stateClasses = [
    disabled && "cg-btn--disabled",
    loading && "cg-btn--loading",
    fullWidth && "cg-btn--full-width",
  ].filter(Boolean).join(" ");

  const combinedClassName = [baseClasses, variantClasses, sizeClasses, stateClasses, className]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      ref={ref}
      type={type}
      className={combinedClassName}
      disabled={disabled || loading}
      onClick={onClick}
      {...props}
    >
      {loading ? (
        <span className="cg-btn__spinner" aria-hidden="true" />
      ) : (
        <>
          {leftIcon && <span className="cg-btn__icon cg-btn__icon--left">{leftIcon}</span>}
          <span className="cg-btn__text">{children}</span>
          {rightIcon && <span className="cg-btn__icon cg-btn__icon--right">{rightIcon}</span>}
        </>
      )}
    </button>
  );
});

Button.displayName = "Button";

export default Button;