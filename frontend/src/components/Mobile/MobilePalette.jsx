import { NODE_CATALOG } from '../../utils/nodeCatalog.js';
import { PaletteGlyph } from '../Canvas/NodePalette.jsx';

/** Bottom bar on small screens: tap a node type to add it in the middle of the view. */
export default function MobilePalette({ onAdd }) {
  return (
    <nav
      className="shrink-0 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
      aria-label="Add a node"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-4 gap-1 p-1.5">
        {NODE_CATALOG.map((item) => (
          <li key={item.type}>
            <button
              type="button"
              onClick={() => onAdd(item.type)}
              className="flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-medium text-ink select-none active:bg-surface-2 short:h-11 short:flex-row short:gap-2"
              aria-label={`Add ${item.title}`}
              data-testid={`palette-${item.type}`}
            >
              <PaletteGlyph type={item.type} />
              {item.title}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
