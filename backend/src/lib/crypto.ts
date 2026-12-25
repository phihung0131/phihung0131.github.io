const encoder = new TextEncoder();

export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

export const randomToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

const digest = (value: string) => crypto.subtle.digest('SHA-256', encoder.encode(value));

export const sha256 = async (value: string) => toBase64Url(new Uint8Array(await digest(value)));

/** Compares digests, so neither the content nor the length of the secret leaks through timing. */
export async function secretsMatch(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return crypto.subtle.timingSafeEqual(a, b);
}
