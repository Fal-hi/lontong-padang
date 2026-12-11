import { useEffect } from 'react';
import { MantineProvider, createTheme, colorsTuple } from '@mantine/core';
import type { CSSVariablesResolver } from '@mantine/core';
import { useThemeStore } from '../stores/themeStore';

const theme = createTheme({
  primaryColor: 'primary',
  primaryShade: 6,
  defaultRadius: 'md',
  // Faces come from the design tokens (src/styles/tokens.css), one source of truth.
  fontFamily: 'var(--font-body)',
  fontFamilyMonospace: 'var(--font-outlier)',
  headings: {
    fontFamily: 'var(--font-display)',
    fontWeight: '700',
  },
  colors: {
    // Primary green palette used across the app (matches Tailwind primary tokens)
    primary: colorsTuple([
      '#ecfdf5',
      '#d1fae5',
      '#a7f3d0',
      '#6ee7b7',
      '#34d399',
      '#10b981',
      '#059669',
      '#047857',
      '#065f46',
      '#064e3b',
    ]),
    secondary: colorsTuple([
      '#faf5ff',
      '#f3e8ff',
      '#e9d5ff',
      '#d8b4fe',
      '#c084fc',
      '#a855f7',
      '#7c3aed',
      '#6d28d9',
      '#5b21b6',
      '#4c1d95',
    ]),
    danger: colorsTuple([
      '#fef2f2',
      '#fee2e2',
      '#fecaca',
      '#fca5a5',
      '#f87171',
      '#ef4444',
      '#dc2626',
      '#b91c1c',
      '#991b1b',
      '#7f1d1d',
    ]),
    warning: colorsTuple([
      '#fffbeb',
      '#fef3c7',
      '#fde68a',
      '#fcd34d',
      '#fbbf24',
      '#f59e0b',
      '#d97706',
      '#b45309',
      '#92400e',
      '#78350f',
    ]),
    info: colorsTuple([
      '#eff6ff',
      '#dbeafe',
      '#bfdbfe',
      '#93c5fd',
      '#60a5fa',
      '#3b82f6',
      '#2563eb',
      '#1d4ed8',
      '#1e40af',
      '#1e3a8a',
    ]),
    success: colorsTuple([
      '#ecfdf5',
      '#d1fae5',
      '#a7f3d0',
      '#6ee7b7',
      '#34d399',
      '#10b981',
      '#059669',
      '#047857',
      '#065f46',
      '#064e3b',
    ]),
    emerald: colorsTuple([
      '#ecfdf5',
      '#d1fae5',
      '#a7f3d0',
      '#6ee7b7',
      '#34d399',
      '#10b981',
      '#059669',
      '#047857',
      '#065f46',
      '#064e3b',
    ]),
  },
});

// Mantine's global CSS is unlayered, so its body colours would win over the
// token ground. Point them at the tokens instead; both schemes read the same
// variables, which tokens.css switches under .dark.
const resolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-body': 'var(--color-paper)',
    '--mantine-color-text': 'var(--color-ink)',
    '--mantine-color-dimmed': 'var(--color-ink-2)',
  },
  dark: {
    '--mantine-color-body': 'var(--color-paper)',
    '--mantine-color-text': 'var(--color-ink)',
    '--mantine-color-dimmed': 'var(--color-ink-2)',
  },
});

// The browser bar takes the page's paper colour: --color-paper in tokens.css,
// light and dark, as hex because theme-color does not read CSS variables.
const THEME_COLOR = { light: '#faf7ef', dark: '#090f0d' } as const;

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const colorScheme = useThemeStore((s) => s.colorScheme);

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[colorScheme]);
  }, [colorScheme]);

  return (
    <MantineProvider theme={theme} forceColorScheme={colorScheme} cssVariablesResolver={resolver}>
      {children}
    </MantineProvider>
  );
}
