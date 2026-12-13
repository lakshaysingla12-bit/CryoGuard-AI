import { forwardRef } from "react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Tabs/Filter Pill component using shared design tokens.
 */
const Tabs = forwardRef(function Tabs({
  items = [],
  value,
  onChange,
  ariaLabel = "Tabs",
  variant = "pills",
  className = "",
  ...props
}, ref) {
  const baseClass = variant === "pills" ? "cg-tab-bar" : "cg-tab-bar cg-tab-bar--underline";

  // Filter out props that should not be passed to the DOM element
  const { buttonClassName, activeClassName, inactiveClassName, ...domProps } = props;

  return (
    <div
      ref={ref}
      className={`${baseClass} ${className}`}
      role="tablist"
      aria-label={ariaLabel}
      {...domProps}
    >
      {items.map((item) => {
        const option = typeof item === "string" ? { value: item, label: item } : item;
        const isActive = option.value === value;
        const classes = [
          "cg-tab-btn",
          buttonClassName,
          isActive ? "cg-tab-btn--active" : "",
          isActive ? activeClassName : "",
          !isActive ? inactiveClassName : "",
          option.disabled ? "cg-tab-btn--disabled" : "",
          option.className,
        ].filter(Boolean).join(" ");

        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-disabled={option.disabled}
            className={classes}
            onClick={() => !option.disabled && onChange?.(option.value)}
            disabled={option.disabled}
          >
            {option.icon && <span className="cg-tab-btn__icon">{option.icon}</span>}
            <span className="cg-tab-btn__label">{option.label}</span>
            {option.count !== undefined && (
              <span className="cg-tab-btn__count">{option.count}</span>
            )}
            {option.badge && <span className="cg-tab-btn__badge">{option.badge}</span>}
          </button>
        );
      })}
    </div>
  );
});

Tabs.displayName = "Tabs";

export default Tabs;