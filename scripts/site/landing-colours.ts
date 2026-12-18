// The colours of the landing page, its style sheet and the colour pairs the contrast check measures
// (spec 008). The style sheet and the pairs are both read from STYLE_RULES, so no colour the page
// uses escapes the check.

export type ColourName =
  | 'page'
  | 'tile'
  | 'text'
  | 'muted'
  | 'border'
  | 'link'
  | 'passText'
  | 'passBack'
  | 'passLine'
  | 'failText'
  | 'failBack'
  | 'failLine'
  | 'warnText'
  | 'warnBack'
  | 'warnLine'
  | 'noneText'
  | 'noneBack'
  | 'noneLine';

export type Theme = 'light' | 'dark';
export type Colours = Record<Theme, Record<ColourName, `#${string}`>>;

// Close to GitHub's own light and dark colours, which visitors of a GitHub project already know.
export const COLOURS = {
  light: {
    page: '#ffffff',
    tile: '#f6f8fa',
    text: '#1f2328',
    muted: '#59636e',
    border: '#818b98',
    link: '#0969da',
    passText: '#116329',
    passBack: '#dafbe1',
    passLine: '#1a7f37',
    failText: '#a40e26',
    failBack: '#ffebe9',
    failLine: '#cf222e',
    warnText: '#7d4e00',
    warnBack: '#fff8c5',
    warnLine: '#9a6700',
    noneText: '#59636e',
    noneBack: '#f6f8fa',
    noneLine: '#818b98',
  },
  dark: {
    page: '#0d1117',
    tile: '#151b23',
    text: '#e6edf3',
    muted: '#9198a1',
    border: '#656c76',
    link: '#4493f8',
    passText: '#7ee787',
    passBack: '#12261e',
    passLine: '#3fb950',
    failText: '#ffa198',
    failBack: '#2d1214',
    failLine: '#f85149',
    warnText: '#e3b341',
    warnBack: '#272115',
    warnLine: '#d29922',
    noneText: '#9198a1',
    noneBack: '#151b23',
    noneLine: '#656c76',
  },
} as const satisfies Colours;

export interface StyleRule {
  selector: string;
  /** Text colour, and the background it is read on. Large text is at least 2 rem and bold. */
  text?: { colour: ColourName; on: ColourName; size: 'normal' | 'large' };
  /** A background the rule itself paints. */
  background?: ColourName;
  /** A border, and the background it is seen against. */
  border?: { colour: ColourName; on: ColourName };
  /** Layout only: spacing, size, fonts. No colour is allowed here. */
  layout?: string;
}

/** WCAG 2.2 level AA: text and links, and large text and borders. */
export const MINIMUM_RATIO = { normal: 4.5, large: 3, border: 3 } as const;

// Every rule that sets a text colour names the background under it, which that rule or the one of
// an element around it paints. The blocks have no background of their own, so text in them is on
// the page.
export const STYLE_RULES: readonly StyleRule[] = [
  {
    selector: 'body',
    text: { colour: 'text', on: 'page', size: 'normal' },
    background: 'page',
    layout: 'font-family: system-ui, sans-serif; max-width: 48rem; margin: 0 auto; padding: 1.5rem 1rem; line-height: 1.5',
  },
  { selector: 'a', text: { colour: 'link', on: 'page', size: 'normal' } },
  { selector: 'h1', layout: 'font-size: 1.75rem; margin: 0 0 0.5rem' },
  { selector: '.tools', layout: 'display: flex; flex-wrap: wrap; gap: 0.5rem; list-style: none; padding: 0; margin: 0.75rem 0' },
  {
    selector: '.tools li',
    text: { colour: 'text', on: 'tile', size: 'normal' },
    background: 'tile',
    border: { colour: 'border', on: 'page' },
    layout: 'border-width: 1px; border-style: solid; border-radius: 999px; padding: 0.1rem 0.7rem; font-size: 0.9rem',
  },
  {
    selector: '.block',
    border: { colour: 'border', on: 'page' },
    layout: 'border-width: 1px; border-style: solid; border-radius: 8px; padding: 0 1rem 1rem; margin: 1.5rem 0',
  },
  { selector: '.banner', layout: 'font-size: 1.25rem; font-weight: 700; border-width: 2px; border-style: solid; border-radius: 6px; padding: 0.5rem 0.75rem' },
  { selector: '.banner.pass', text: { colour: 'passText', on: 'passBack', size: 'normal' }, background: 'passBack', border: { colour: 'passLine', on: 'page' } },
  { selector: '.banner.fail', text: { colour: 'failText', on: 'failBack', size: 'normal' }, background: 'failBack', border: { colour: 'failLine', on: 'page' } },
  { selector: '.banner.warn', text: { colour: 'warnText', on: 'warnBack', size: 'normal' }, background: 'warnBack', border: { colour: 'warnLine', on: 'page' } },
  { selector: '.banner.none', text: { colour: 'noneText', on: 'noneBack', size: 'normal' }, background: 'noneBack', border: { colour: 'noneLine', on: 'page' } },
  { selector: '.tiles', layout: 'display: flex; flex-wrap: wrap; gap: 0.75rem; list-style: none; padding: 0; margin: 1rem 0' },
  {
    selector: '.tile',
    text: { colour: 'text', on: 'tile', size: 'normal' },
    background: 'tile',
    border: { colour: 'border', on: 'page' },
    layout: 'box-sizing: border-box; flex: 1 1 7rem; border-width: 1px; border-style: solid; border-radius: 6px; padding: 0.5rem 0.75rem',
  },
  { selector: '.tile.fail', border: { colour: 'failLine', on: 'page' }, layout: 'border-width: 2px' },
  { selector: '.tile.warn', border: { colour: 'warnLine', on: 'page' }, layout: 'border-width: 2px' },
  { selector: '.number', text: { colour: 'text', on: 'tile', size: 'large' }, layout: 'display: block; font-size: 2rem; font-weight: 700; line-height: 1.2' },
  { selector: '.tile.fail .number', text: { colour: 'failLine', on: 'tile', size: 'large' } },
  { selector: '.tile.warn .number', text: { colour: 'warnLine', on: 'tile', size: 'large' } },
  {
    selector: '.note',
    text: { colour: 'warnText', on: 'warnBack', size: 'normal' },
    background: 'warnBack',
    border: { colour: 'warnLine', on: 'page' },
    layout: 'border-width: 0 0 0 4px; border-style: solid; padding: 0.5rem 0.75rem',
  },
  // A link in a note takes the note's own colour, so its pair is the note's.
  { selector: '.note a', text: { colour: 'warnText', on: 'warnBack', size: 'normal' } },
  { selector: '.names', layout: 'padding-left: 1.25rem; overflow-wrap: anywhere' },
  { selector: '.more', text: { colour: 'muted', on: 'page', size: 'normal' } },
  { selector: '.report a', layout: 'font-weight: 700' },
  { selector: '.details', layout: 'display: grid; grid-template-columns: max-content 1fr; gap: 0.1rem 1rem; margin: 1rem 0; overflow-wrap: anywhere' },
  { selector: '.details dt', text: { colour: 'muted', on: 'page', size: 'normal' } },
  { selector: '.details dd', layout: 'margin: 0' },
  { selector: 'footer', text: { colour: 'muted', on: 'page', size: 'normal' } },
  { selector: '.date', layout: 'white-space: nowrap' },
];

function variableName(colour: ColourName): string {
  return `--${colour.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

function variables(theme: Theme, colours: Colours): string {
  const entries = Object.entries(colours[theme]) as [ColourName, string][];
  return `:root { ${entries.map(([name, value]) => `${variableName(name)}: ${value};`).join(' ')} }`;
}

function ruleCss({ selector, text, background, border, layout }: StyleRule): string {
  const declarations = [
    ...(text ? [`color: var(${variableName(text.colour)})`] : []),
    ...(background ? [`background: var(${variableName(background)})`] : []),
    ...(border ? [`border-color: var(${variableName(border.colour)})`] : []),
    ...(layout ? [layout] : []),
  ];
  return `${selector} { ${declarations.join('; ')}; }`;
}

/** The page's style sheet: the colours as variables, light then dark, and every rule. */
export function styleSheet(colours: Colours = COLOURS, rules: readonly StyleRule[] = STYLE_RULES): string {
  return [
    variables('light', colours),
    `@media (prefers-color-scheme: dark) { ${variables('dark', colours)} }`,
    ...rules.map(ruleCss),
  ].join('\n');
}

export interface ContrastPair {
  name: string;
  foreground: string;
  background: string;
  minimum: number;
}

/** Every colour pair the rules put on the page, in both themes. */
export function contrastPairs(colours: Colours = COLOURS, rules: readonly StyleRule[] = STYLE_RULES): ContrastPair[] {
  return (['light', 'dark'] as const).flatMap((theme) =>
    rules.flatMap(({ selector, text, border }) => [
      ...(text
        ? [{ name: `${theme} ${selector} text`, foreground: colours[theme][text.colour], background: colours[theme][text.on], minimum: MINIMUM_RATIO[text.size] }]
        : []),
      ...(border
        ? [{ name: `${theme} ${selector} border`, foreground: colours[theme][border.colour], background: colours[theme][border.on], minimum: MINIMUM_RATIO.border }]
        : []),
    ]),
  );
}

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

/** WCAG 2.2's contrast ratio of two `#rrggbb` colours, from 1 to 21. */
export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

/** The pairs below their rule, with their ratio. */
export function contrastFailures(colours: Colours = COLOURS, rules: readonly StyleRule[] = STYLE_RULES): (ContrastPair & { ratio: number })[] {
  return contrastPairs(colours, rules)
    .map((pair) => ({ ...pair, ratio: contrastRatio(pair.foreground, pair.background) }))
    .filter(({ ratio, minimum }) => ratio < minimum);
}
