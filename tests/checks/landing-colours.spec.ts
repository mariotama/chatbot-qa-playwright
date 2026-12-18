import { expect, test } from '@playwright/test';
import { COLOURS, contrastFailures, contrastPairs, contrastRatio, styleSheet } from '../../scripts/site/landing-colours.ts';
import type { ColourName } from '../../scripts/site/landing-colours.ts';

// The 148 named colours of CSS Color 4.
const NAMED_COLOURS = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown
burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue
darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory
khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen
lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive
olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke
yellow yellowgreen`.split(/\s+/);

// The system colours of CSS Color 4, lower-cased like the values they are compared with.
const SYSTEM_COLOURS = `canvas canvastext linktext visitedtext activetext buttonface buttontext buttonborder field fieldtext
highlight highlighttext selecteditem selecteditemtext mark marktext graytext accentcolor accentcolortext`.split(/\s+/);

// Matched by whole function name, so `lch` is not found inside `oklch(`, nor `color` inside `color-mix(`.
const COLOUR_FUNCTIONS = ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix'];
const COLOUR_KEYWORDS = ['transparent', 'currentcolor', ...SYSTEM_COLOURS, ...NAMED_COLOURS];
const VARIABLE_NAMES = new Set(Object.keys(COLOURS.light).map((name) => `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`));

/**
 * Every colour in a style sheet that does not come from the constants. The two blocks of variables
 * are removed first. Only declaration values are searched, and names and functions as whole words, so a selector,
 * a property name or a word such as `!important`, which holds `tan`, is not mistaken for a colour.
 */
function coloursOutsideConstants(css: string): string[] {
  const rules = css.replace(/@media \(prefers-color-scheme: dark\) \{ :root \{[^}]*\} \}/, '').replace(/:root \{[^}]*\}/, '');
  const values = [...rules.matchAll(/\{([^{}]*)\}/g)].flatMap(([, body]) =>
    (body ?? '')
      .split(';')
      .map((declaration) => declaration.slice(declaration.indexOf(':') + 1).trim().toLowerCase())
      .filter((value) => value !== ''),
  );
  return values.flatMap((value) => {
    const words = new Set(value.split(/[^a-z-]+/));
    const functions = new Set([...value.matchAll(/([a-z-]+)\(/g)].map(([, name]) => name ?? ''));
    const variables = [...value.matchAll(/var\((--[a-z-]+)\)/g)].map(([, name]) => name ?? '');
    return [
      ...(value.includes('#') ? [`a hex colour in "${value}"`] : []),
      ...COLOUR_FUNCTIONS.filter((name) => functions.has(name)).map((name) => `${name}( in "${value}"`),
      ...COLOUR_KEYWORDS.filter((name) => words.has(name)).map((name) => `${name} in "${value}"`),
      ...variables.filter((name) => !VARIABLE_NAMES.has(name)).map((name) => `the unknown variable ${name} in "${value}"`),
    ];
  });
}

test('lists the 148 named colours and the 19 system colours of CSS once each', () => {
  expect(new Set(NAMED_COLOURS).size).toBe(148);
  expect(new Set(SYSTEM_COLOURS).size).toBe(19);
});

test('computes the contrast ratio of WCAG 2.2', () => {
  expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  expect(contrastRatio('#777777', '#ffffff')).toBeLessThan(4.5);
  expect(contrastRatio('#0969da', '#0969da')).toBe(1);
});

test('meets the contrast rule with every colour pair the page uses, light and dark', () => {
  const failures = contrastFailures().map(({ name, ratio, minimum }) => `${name}: ${ratio.toFixed(2)} to 1, below ${minimum}`);

  expect(failures).toEqual([]);
  expect(contrastPairs().length).toBeGreaterThan(0);
});

test('reports a text pair that is too pale', () => {
  const pale = { ...COLOURS, light: { ...COLOURS.light, passText: '#8fd19e' } } as const;

  expect(contrastFailures(pale).map(({ name }) => name)).toEqual(['light .banner.pass text']);
});

test('reports a border that is too pale', () => {
  const pale = { ...COLOURS, light: { ...COLOURS.light, border: '#d1d9e0' } } as const;

  expect(contrastFailures(pale).map(({ name }) => name)).toContain('light .block border');
});

test('takes every colour of the style sheet from the constants', () => {
  expect(coloursOutsideConstants(styleSheet())).toEqual([]);
});

test('finds a colour written outside the constants, but not a word that holds a colour name', () => {
  const rule = (layout: string) => styleSheet(COLOURS, [{ selector: '.tile', layout }]);

  expect(coloursOutsideConstants(rule('color: #999'))).toHaveLength(1);
  expect(coloursOutsideConstants(rule('color: tan'))).toEqual(['tan in "tan"']);
  expect(coloursOutsideConstants(rule('outline: 1px solid currentColor'))).toHaveLength(1);
  expect(coloursOutsideConstants(rule('color: oklch(0.7 0.1 20)'))).toEqual(['oklch( in "oklch(0.7 0.1 20)"']);
  expect(coloursOutsideConstants(rule('color: color(srgb 1 0 0)'))).toEqual(['color( in "color(srgb 1 0 0)"']);
  expect(coloursOutsideConstants(rule('background: Canvas'))).toEqual(['canvas in "canvas"']);
  expect(coloursOutsideConstants(rule('border-color: AccentColor'))).toEqual(['accentcolor in "accentcolor"']);
  expect(coloursOutsideConstants(rule('color: var(--brand)'))).toEqual(['the unknown variable --brand in "var(--brand)"']);
  expect(coloursOutsideConstants(rule('font-weight: 700 !important'))).toEqual([]);
});

test('has a variable for every colour, in both themes', () => {
  const names = Object.keys(COLOURS.light) as ColourName[];

  expect(Object.keys(COLOURS.dark).sort()).toEqual([...names].sort());
});
