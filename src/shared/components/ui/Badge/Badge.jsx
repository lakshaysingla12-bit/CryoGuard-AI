import { forwardRef } from "react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Badge/Status component using shared design tokens.
 */
const Badge = forwardRef(function Badge({
  variant = "secondary",
  size = "md",
  children,
  className = "",
  dot = false,
  ...props
}, ref) {
  const variantClasses = `cg-badge--${variant}`;
  const sizeClasses = `cg-badge--${size}`;

  const combinedClassName = ["cg-badge", variantClasses, sizeClasses, className]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      ref={ref}
      className={combinedClassName}
      {...props}
    >
      {dot && <span className="cg-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
});

Badge.displayName = "Badge";

export default Badge;