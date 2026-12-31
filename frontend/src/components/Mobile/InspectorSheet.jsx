import { useKeyboardInset } from '../../hooks/useKeyboardInset.js';
import { InspectorBody, useInspectorTitle } from '../Inspector/Inspector.jsx';

/** The inspector as a bottom sheet. The canvas above it stays usable. */
export default function InspectorSheet({ onClose }) {
  const title = useInspectorTitle();
  const keyboard = useKeyboardInset();

  return (
    <section
      className="fixed inset-x-0 z-30 mx-auto flex max-w-xl flex-col rounded-t-2xl border border-b-0 border-line bg-surface shadow-pop"
      style={{ bottom: keyboard, maxHeight: `calc((100dvh - ${keyboard}px) * 0.65)` }}
      aria-label="Inspector"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-line py-1.5 pr-2 pl-4">
        <h2 className="panel-title">{title}</h2>
        <button type="button" className="btn btn-ghost text-primary" onClick={onClose}>
          Done
        </button>
      </header>
      <div className={`overflow-y-auto overscroll-contain ${keyboard ? '' : 'pb-[env(safe-area-inset-bottom)]'}`}>
        <InspectorBody />
      </div>
    </section>
  );
}
