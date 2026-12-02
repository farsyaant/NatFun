import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/Icons";

interface ModalProps {
  onClose: () => void;
  ariaLabel: string;
  closeLabel?: string;
  backdropClassName?: string;
  panelClassName?: string;
  closeClassName?: string;
  children: ReactNode;
}

/**
 * Dialog aksesibel bersama: mengunci scroll body, memerangkap Tab/Shift+Tab,
 * mendukung tombol Escape, serta mengembalikan fokus ke elemen pemicu saat ditutup.
 */
export default function Modal({
  onClose,
  ariaLabel,
  closeLabel = "Tutup dialog",
  backdropClassName = "fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4",
  panelClassName = "max-h-[85vh] max-w-3xl overflow-auto rounded-2xl border border-border bg-surface p-3",
  closeClassName = "absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-surface text-ink shadow-sm hover:bg-surface-subtle",
  children,
}: ModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={backdropClassName}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        title={`${closeLabel} (Esc)`}
        className={closeClassName}
      >
        <CloseIcon />
      </button>
      <div onClick={(e) => e.stopPropagation()} className={panelClassName}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
