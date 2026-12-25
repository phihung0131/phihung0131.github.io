import type { Locale } from '@portfolio/contract';

export const fieldId = (name: string, locale?: Locale) =>
  locale ? `field-${name}-${locale}` : `field-${name}`;

/** Waits for the tab or language that holds the field to be shown, then moves focus into it. */
export function focusField(id: string) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const element = document.getElementById(id);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: 'center' });
    }),
  );
}
