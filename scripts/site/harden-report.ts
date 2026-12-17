// Removes Allure's analytics from a built report, adds a Content-Security-Policy, and checks that a
// folder loads nothing from another site (spec 006, amendment "No third-party scripts").
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

/**
 * What a report may load: its own files, the fonts it embeds as `data:` and the `blob:` addresses it
 * builds for attachments. Never another host. Inline scripts and styles are Allure's own.
 */
export const REPORT_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' data: blob:",
  "frame-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

/** The landing page has no script, image or font. */
export const LANDING_PAGE_POLICY = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

const CHARSET_TAG = '<meta charset="utf-8">';

const ANALYTICS_LOADER = /<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=[^"]*"><\/script>/;
const ANALYTICS_CALL = /<script>(?:(?!<\/script>)[\s\S])*?\bgtag\((?:(?!<\/script>)[\s\S])*<\/script>/;
const ANALYTICS_BLOCK = new RegExp(`${ANALYTICS_LOADER.source}(\\s*)${ANALYTICS_CALL.source}`);

/**
 * Removes the analytics block as Allure 3.34.1 writes it. Without a match it changes nothing:
 * findExternalLoads decides whether what is left is acceptable.
 */
export function stripAnalytics(html: string): string {
  return html.replace(ANALYTICS_BLOCK, (_block, between: string) => between);
}

/** Adds the policy before any script, or refuses a page where that is not certain. */
export function addCsp(html: string, policy: string): string {
  if (/http-equiv\s*=\s*["']?content-security-policy/i.test(html)) {
    throw new Error('The page already has a Content-Security-Policy.');
  }
  const position = html.indexOf(CHARSET_TAG);
  if (position === -1) {
    throw new Error(`The page has no ${CHARSET_TAG}, so there is no known place for the Content-Security-Policy.`);
  }
  const end = position + CHARSET_TAG.length;
  if (/<script\b/i.test(html.slice(0, end))) {
    throw new Error(`The page has a script before ${CHARSET_TAG}, which the Content-Security-Policy would not cover.`);
  }
  return `${html.slice(0, end)}\n    <meta http-equiv="Content-Security-Policy" content="${policy}">${html.slice(end)}`;
}

// The rest of a tag, up to its closing bracket. A bracket inside a quoted value does not end it.
const TAG_REST = `(?:"[^"]*"|'[^']*'|[^'">])*`;
const LOADING_TAG = new RegExp(`<(script|link|img|iframe|frame|source|video|audio|embed|object)(?=[\\s/>])(${TAG_REST})>`, 'gi');
const SCRIPT_ELEMENT = new RegExp(`(<script(?=[\\s/>])${TAG_REST}>)([\\s\\S]*?)</script`, 'gi');
const STYLE_ELEMENT = new RegExp(`(<style(?=[\\s/>])${TAG_REST}>)([\\s\\S]*?)</style`, 'gi');
const ATTRIBUTE = /([^\s"'=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
const CSS_ADDRESS = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))|@import\s*(?:"([^"]*)"|'([^']*)')/gi;
const ANALYTICS_MARKERS = ['googletagmanager', 'google-analytics', 'gtag('];

/** Reads an address as a browser does, which ignores spaces around it and treats \ as /. */
function isExternal(address: string): boolean {
  return /^(?:https?:|[\\/]{2})/i.test(address.replace(/[\t\n\r]/g, '').trim());
}

function externalInCss(css: string): string[] {
  return [...css.matchAll(CSS_ADDRESS)]
    .map(([, ...groups]) => groups.find((group) => group !== undefined) ?? '')
    .filter(isExternal)
    .map((address) => `the style sheet loads ${address.trim()}`);
}

// Addresses in scripts are not judged: a bundle holds XML namespaces and links, which load nothing.
function markersInScript(script: string): string[] {
  return ANALYTICS_MARKERS.filter((marker) => script.includes(marker)).map((marker) => `a script holds the analytics marker ${marker}`);
}

function externalInHtml(html: string): string[] {
  const found: string[] = [];
  // The contents of scripts and styles are judged by their own rules, and then left out, so markup
  // inside a script's text is not read as an element of the page.
  const markup = html
    .replace(SCRIPT_ELEMENT, (_element, tag: string, script: string) => {
      found.push(...markersInScript(script));
      return `${tag}</script`;
    })
    .replace(STYLE_ELEMENT, (_element, tag: string, css: string) => {
      found.push(...externalInCss(css));
      return `${tag}</style`;
    });
  for (const [, name = '', attributes = ''] of markup.matchAll(LOADING_TAG)) {
    const element = name.toLowerCase();
    for (const [, attribute = '', double, single, bare] of attributes.matchAll(ATTRIBUTE)) {
      const address = double ?? single ?? bare ?? '';
      const loads = ['src', 'href'].includes(attribute.toLowerCase()) || (element === 'object' && attribute.toLowerCase() === 'data');
      if (loads && isExternal(address)) {
        found.push(`<${element}> loads ${address.trim()}`);
      }
    }
  }
  return found;
}

/** What one file would load from another site, judged by its extension. Other files give nothing. */
export function findExternalLoads(path: string, text: string): string[] {
  const rules: Record<string, (text: string) => string[]> = { '.html': externalInHtml, '.css': externalInCss, '.js': markersInScript };
  const rule = rules[extname(path).toLowerCase()];
  return rule ? rule(text).map((finding) => `${path}: ${finding}`) : [];
}

export function hardenReport(folder: string, policy: string = REPORT_POLICY): void {
  const page = join(folder, 'index.html');
  writeFileSync(page, addCsp(stripAnalytics(readFileSync(page, 'utf8')), policy));
}

/** Throws with every finding in the folder, so nothing that follows publishes or opens it. */
export function checkFolder(folder: string): void {
  const findings = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && ['.html', '.css', '.js'].includes(extname(entry.name).toLowerCase()))
    .map((entry) => join(entry.parentPath, entry.name))
    .flatMap((path) => findExternalLoads(path, readFileSync(path, 'utf8')));
  if (findings.length > 0) {
    throw new Error(`${folder} would load something from another site:\n${findings.map((finding) => `  - ${finding}`).join('\n')}`);
  }
}
