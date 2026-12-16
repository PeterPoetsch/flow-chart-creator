import { useEffect, useRef, useState } from 'react';

/**
 * Button + popover menu. `children` is a render function receiving `close`.
 */
export default function Dropdown({ trigger, children, align = 'right', label }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={root}>
      {trigger({ open, toggle: () => setOpen((o) => !o), 'aria-label': label })}
      {open ? (
        <div role="menu" className={`menu absolute top-full mt-1.5 ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}
