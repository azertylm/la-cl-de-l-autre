import { useEffect, useState } from 'react';

export interface AlphabetteState {
  isDark: boolean;
  isBig: boolean;
}

function readAlphabetteState(): AlphabetteState {
  const html = document.documentElement;
  const body = document.body;

  const themeAttr = (
    html.getAttribute('data-ab-theme') ||
    body?.getAttribute('data-ab-theme') ||
    html.getAttribute('data-theme') ||
    ''
  ).toLowerCase();

  const isDark =
    themeAttr === 'dark' ||
    themeAttr === 'night' ||
    themeAttr === 'sombre' ||
    html.classList.contains('dark') ||
    html.classList.contains('ab-dark') ||
    Boolean(body?.classList.contains('dark'));

  const bigAttr = (
    html.getAttribute('data-ab-big') ||
    body?.getAttribute('data-ab-big') ||
    html.getAttribute('data-big') ||
    ''
  ).toLowerCase();

  const isBig =
    bigAttr === 'true' ||
    bigAttr === '1' ||
    bigAttr === 'on' ||
    html.classList.contains('ab-big') ||
    html.classList.contains('big') ||
    html.classList.contains('big-mode') ||
    Boolean(body?.classList.contains('ab-big')) ||
    Boolean(body?.classList.contains('big-mode'));

  return { isDark, isBig };
}

export function useAlphabetteSync(): AlphabetteState {
  const [state, setState] = useState<AlphabetteState>(() => readAlphabetteState());

  useEffect(() => {
    const sync = () => {
      const next = readAlphabetteState();
      setState((prev) =>
        prev.isDark === next.isDark && prev.isBig === next.isBig ? prev : next
      );
    };

    sync();

    const observer = new MutationObserver(() => {
      sync();
    });

    const config: MutationObserverInit = {
      attributes: true,
      attributeFilter: ['data-ab-theme', 'data-theme', 'data-ab-big', 'data-big', 'class', 'style'],
    };

    observer.observe(document.documentElement, config);
    if (document.body) {
      observer.observe(document.body, config);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return state;
}
