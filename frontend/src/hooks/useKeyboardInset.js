import { useEffect, useState } from 'react';

/**
 * Height covered by the on-screen keyboard. iOS Safari lays the keyboard over the page
 * instead of resizing it, so anything fixed to the bottom has to move up by this much.
 */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const update = () => {
      // Pinch-zooming the page also shrinks the visual viewport; that is not a keyboard.
      if (viewport.scale > 1.01) return;
      setInset(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  return inset;
}
