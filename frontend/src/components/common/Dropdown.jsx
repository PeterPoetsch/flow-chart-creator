import { useEffect, useRef, useState } from 'react';

/**
 * Button + popover menu. `children` is a render function receiving `close`.
 */
export default function Dropdown({ trigger, children, align = 'right', label, panelClassName = '' }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    // pointerdown in the capture phase also sees taps on the canvas, which swallows mouse events.
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // A menu opened near the bottom of a scrolling page would otherwise be cut off.
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  return (
    <div className="relative" ref={root}>
      {trigger({ open, toggle: () => setOpen((o) => !o), 'aria-label': label })}
      {open ? (
        <div
          ref={panel}
          role="menu"
          className={`menu absolute top-full mt-1.5 ${align === 'right' ? 'right-0' : 'left-0'} ${panelClassName}`}
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}
