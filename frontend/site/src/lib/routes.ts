import { LOCALES } from '@portfolio/contract';

export const localePaths = () =>
  LOCALES.map((locale) => ({ params: { locale }, props: { locale } }));
