import { useEffect, Fragment } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "@shared/styles/sharedComponents.css";

/**
 * Reusable Modal component using shared design tokens.
 * Supports both card and full-screen variants.
 */
export default function Modal({
  isOpen = true,
  onClose,
  title,
  children,
  size = "md",
  closeOnOverlayClick = true,
  closeOnEscape = true,
  showCloseButton = true,
  className = "",
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && closeOnEscape) {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, closeOnEscape, onClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: "cg-modal--sm",
    md: "cg-modal--md",
    lg: "cg-modal--lg",
    xl: "cg-modal--xl",
    full: "cg-modal--full",
  }[size];

  const modalContent = (
    <div
      className={`cg-modal-backdrop ${className}`}
      onClick={closeOnOverlayClick ? onClose : undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? "cg-modal-title" : undefined}
    >
      <div className={`cg-modal ${sizeClasses}`} onClick={(e) => e.stopPropagation()}>
        {(title || showCloseButton) && (
          <div className="cg-modal__header">
            {title && <h3 id="cg-modal-title" className="cg-modal__title">{title}</h3>}
            {showCloseButton && (
              <button
                type="button"
                className="cg-modal__close"
                onClick={onClose}
                aria-label="Close modal"
              >
                <X size={18} strokeWidth={2} />
              </button>
            )}
          </div>
        )}
        <div className="cg-modal__body">{children}</div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }

  return <Fragment>{modalContent}</Fragment>;
}