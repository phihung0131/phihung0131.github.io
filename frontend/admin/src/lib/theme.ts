import { useState } from 'react';

export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

const root = document.documentElement;

export function useTheme() {
  const [theme, setTheme] = useState(root.dataset.theme as Theme);
  return [
    theme,
    (next: Theme) => {
      localStorage.setItem('theme', next);
      root.dataset.theme = next;
      setTheme(next);
    },
  ] as const;
}
