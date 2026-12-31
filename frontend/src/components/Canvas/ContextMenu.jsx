import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MOD_LABEL } from '../../hooks/useKeyboardShortcuts.js';
import Icon from '../common/Icon.jsx';

/**
 * Right-click menu. `menu` = { x, y, nodeIds, edgeIds } in client coordinates.
 */
export default function ContextMenu({ menu, onClose, onDuplicate, onDelete, onDisconnect }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: menu.x, top: menu.y });

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({
      left: Math.min(menu.x, window.innerWidth - rect.width - 8),
      top: Math.min(menu.y, window.innerHeight - rect.height - 8),
    });
  }, [menu.x, menu.y]);

  useEffect(() => {
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onClose);
    window.addEventListener('wheel', onClose, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onClose);
      window.removeEventListener('wheel', onClose);
    };
  }, [onClose]);

  const hasNodes = menu.nodeIds.length > 0;
  const run = (fn) => () => {
    fn();
    onClose();
  };

  return (
    <div ref={ref} role="menu" className="menu fixed" style={pos} onContextMenu={(e) => e.preventDefault()}>
      <button type="button" role="menuitem" className="menu-item" disabled={!hasNodes} onClick={run(onDuplicate)}>
        <span className="flex items-center gap-2">
          <Icon name="copy" size={15} className="text-muted" /> Duplicate
        </span>
        <span className="kbd">{MOD_LABEL}+D</span>
      </button>
      <button type="button" role="menuitem" className="menu-item" disabled={!hasNodes} onClick={run(onDisconnect)}>
        <span className="flex items-center gap-2">
          <Icon name="disconnect" size={15} className="text-muted" /> Disconnect
        </span>
      </button>
      <div className="my-1 h-px bg-line" />
      <button type="button" role="menuitem" className="menu-item text-danger" onClick={run(onDelete)}>
        <span className="flex items-center gap-2">
          <Icon name="trash" size={15} /> Delete
        </span>
        <span className="kbd">Del</span>
      </button>
    </div>
  );
}
