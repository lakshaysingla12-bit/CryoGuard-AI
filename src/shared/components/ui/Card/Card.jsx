import { forwardRef } from "react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Card component using shared design tokens.
 */
const Card = forwardRef(function Card({
  variant = "default",
  padding = "md",
  children,
  className = "",
  onClick,
  ...props
}, ref) {
  const variantClasses = `cg-card--${variant}`;
  const paddingClasses = `cg-card--p-${padding}`;
  const interactiveClass = onClick ? "cg-card--interactive" : "";

  const combinedClassName = ["cg-card", variantClasses, paddingClasses, interactiveClass, className]
    .filter(Boolean)
    .join(" ");

  const Component = onClick ? "button" : "div";

  return (
    <Component
      ref={ref}
      className={combinedClassName}
      onClick={onClick}
      type={onClick ? "button" : undefined}
      {...props}
    >
      {children}
    </Component>
  );
});

Card.displayName = "Card";

export default Card;