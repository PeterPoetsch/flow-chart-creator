import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/** Accessible modal dialog: Escape and backdrop click close it, focus moves inside. */
export default function Modal({ title, onClose, children, footer, width = 'max-w-md' }) {
  const panel = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    const first = panel.current?.querySelector('[data-autofocus], input, textarea, button');
    first?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${width} rounded-xl border border-line bg-surface shadow-pop`}
      >
        <div className="px-5 pt-4 pb-2 text-base font-semibold text-ink">{title}</div>
        <div className="px-5 pb-4 text-sm text-muted">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
