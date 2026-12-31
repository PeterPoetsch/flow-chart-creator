import { useCallback, useSyncExternalStore } from 'react';

/**
 * Phones, portrait tablets and landscape phones: too little room for the two sidebars.
 * Keep in sync with the `compact` variant in styles/theme.css.
 */
export const COMPACT_QUERY = '(width < 900px), ((height < 500px) and (pointer: coarse))';
export const TOUCH_QUERY = '(pointer: coarse)';

export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

export const useIsCompact = () => useMediaQuery(COMPACT_QUERY);
export const useIsTouch = () => useMediaQuery(TOUCH_QUERY);
