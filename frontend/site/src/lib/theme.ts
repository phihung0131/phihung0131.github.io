type Rgb = [number, number, number];

const parse = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];
const toHex = (rgb: Rgb) =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

const mix = (from: string, to: string, amount: number) => {
  const a = parse(from);
  const b = parse(to);
  return toHex([0, 1, 2].map((i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * amount) as Rgb);
};

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

export function readableOn(color: string, backgrounds: string[], target: '#000000' | '#ffffff') {
  for (let amount = 0; amount < 1; amount += 0.04) {
    const candidate = mix(color, target, amount);
    if (backgrounds.every((bg) => contrast(candidate, bg) >= 4.5)) return candidate;
  }
  return target;
}

export const foregroundFor = (background: string) =>
  contrast(background, '#0d1112') >= contrast(background, '#ffffff') ? '#0d1112' : '#ffffff';

const LIGHT = {
  paper: '#f2f4f3',
  raised: '#fafbfa',
  line: '#c9d0cd',
  ink: '#101415',
  muted: '#4a5351',
  glass: '#dfe7e3',
  tint: '#cbd9d2',
  'tint-line': '#a9bbb2',
  'plate-line': '#c9d0cd',
  slab: '#121819',
  'slab-line': '#374241',
  'slab-ink': '#eceeed',
  'slab-muted': '#a9b4b1',
  success: '#14532d',
  'success-background': '#e0efe1',
  warning: '#6b3d00',
  'warning-background': '#f7ecd2',
  danger: '#8a1c1c',
  'danger-background': '#f8e4e0',
};
const DARK = {
  paper: '#0d1112',
  raised: '#161c1d',
  line: '#313b3b',
  ink: '#eceeed',
  muted: '#a3adab',
  glass: '#1f2e2b',
  tint: '#182522',
  'tint-line': '#34463f',
  'plate-line': '#ffffff',
  slab: '#161b1c',
  'slab-line': '#3b4a47',
  'slab-ink': '#eceeed',
  'slab-muted': '#acb8b4',
  success: '#a9dcb0',
  'success-background': '#17301d',
  warning: '#eec981',
  'warning-background': '#362a10',
  danger: '#f3b0a6',
  'danger-background': '#3b1b18',
};

const BOTH_THEMES = {
  'name-on-photo': '#ffffff',
  plate: '#ffffff',
  'slab-danger': '#f3b0a6',
  'portrait-stand-in': 'linear-gradient(115deg, #3d5951 0 32%, #55756b 32% 58%, #48675e 58%)',
  sheet: '#ffffff',
  'sheet-ink': '#101415',
  'sheet-muted': '#4a5351',
  'sheet-line': '#bfc6c3',
};

const declarations = (tokens: Record<string, string>) =>
  Object.entries(tokens)
    .map(([name, value]) => `--${name}:${value}`)
    .join(';');

export const iconColors = (accentDark: string) => ({
  tile: LIGHT.slab,
  p: LIGHT['slab-ink'],
  h: readableOn(accentDark, [LIGHT.slab], '#ffffff'),
});

export function themeCss(accentLight: string, accentDark: string): string {
  const light = readableOn(
    accentLight,
    [LIGHT.paper, LIGHT.raised, LIGHT.glass, LIGHT.tint],
    '#000000',
  );
  const dark = readableOn(accentDark, [DARK.paper, DARK.raised, DARK.glass, DARK.tint], '#ffffff');
  const lightCss = declarations({
    ...LIGHT,
    accent: light,
    name: LIGHT.ink,
    'on-accent': foregroundFor(light),
    'slab-accent': readableOn(accentDark, [LIGHT.slab], '#ffffff'),
  });
  const darkCss = declarations({
    ...DARK,
    accent: dark,
    name: dark,
    'on-accent': foregroundFor(dark),
    'slab-accent': readableOn(accentDark, [DARK.slab], '#ffffff'),
  });
  return [
    `:root{color-scheme:light;${declarations(BOTH_THEMES)};${lightCss}}`,
    `:root[data-theme=dark]{color-scheme:dark;${darkCss}}`,
  ].join('\n');
}
