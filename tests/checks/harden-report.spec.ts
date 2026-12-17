import { expect, test } from '@playwright/test';
import { REPORT_POLICY, addCsp, findExternalLoads, stripAnalytics } from '../../scripts/site/harden-report.ts';

// Hand-written pages, as Allure 3.34.1 writes its index.html. They need no report and no network.

const ANALYTICS = [
  '<script async src="https://www.googletagmanager.com/gtag/js?id=G-LNDJ3J7WT0"></script>',
  `<script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-LNDJ3J7WT0', {
          "report": "awesome",
          "allureVersion": "3.34.1",
          "reportUuid": "cbad37e9-fd0a-4822-8d10-c575c3fd4447",
          "single_file": "false"
        });
    </script>`,
] as const;

function reportPage(analytics: readonly [string, string]): string {
  return `<!DOCTYPE html>
<html dir="ltr" lang="en">
<head>
    <meta charset="utf-8">
    <title> Larkfield chatbot, simulated run </title>
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3C/svg%3E">
    <script>
      window.allureReportOptions = {"id":"awesome","repository":{"url":"https://github.com/owner/repo"}}
    </script>
</head>
<body>
    <div id="app"></div>
    <script>
      window.allure = window.allure || {};
    </script>
    <script   src="app-6b18034d27687d2999a4.js"></script>
    ${analytics[0]}
    ${analytics[1]}
    
      <script async>
        window.allureReportDataReady = true;
      </script>
</body>
</html>
`;
}

test.describe('removing the analytics', () => {
  test('removes both analytics scripts and nothing else', () => {
    expect(stripAnalytics(reportPage(ANALYTICS))).toBe(reportPage(['', '']));
  });

  test('leaves a page without the block unchanged', () => {
    const page = reportPage(['', '']);

    expect(stripAnalytics(page)).toBe(page);
  });

  test('a report is clean after the removal, and not before', () => {
    expect(findExternalLoads('index.html', reportPage(ANALYTICS))).toHaveLength(2);
    expect(findExternalLoads('index.html', stripAnalytics(reportPage(ANALYTICS)))).toEqual([]);
  });
});

test.describe('adding the Content-Security-Policy', () => {
  test('puts the policy right after the charset and before the first script', () => {
    const page = addCsp(reportPage(ANALYTICS), REPORT_POLICY);

    expect(page).toMatch(/<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="default-src 'self'; [^"]*">/);
    expect(page.indexOf('Content-Security-Policy')).toBeLessThan(page.indexOf('<script'));
  });

  test('refuses a page without the charset tag', () => {
    expect(() => addCsp('<html><head><title>Report</title></head></html>', REPORT_POLICY)).toThrow('has no <meta charset="utf-8">');
  });

  test('refuses a page that already has a policy', () => {
    const page = addCsp(reportPage(ANALYTICS), REPORT_POLICY);

    expect(() => addCsp(page, REPORT_POLICY)).toThrow('already has a Content-Security-Policy');
  });

  test('refuses a page with a script before the charset tag', () => {
    expect(() => addCsp('<head><script>run()</script><meta charset="utf-8"></head>', REPORT_POLICY)).toThrow('has a script before');
  });

  test('allows no other host', () => {
    expect(REPORT_POLICY).not.toMatch(/https?:|\*|\/\//);
  });
});

test.describe('finding what a file loads from another site', () => {
  const external: { name: string; file: string; text: string; finding: string }[] = [
    { name: 'an external script', file: 'index.html', text: '<script async src="https://example.com/a.js"></script>', finding: '<script> loads https://example.com/a.js' },
    { name: 'a protocol-relative script', file: 'index.html', text: '<script src="//example.com/a.js"></script>', finding: '<script> loads //example.com/a.js' },
    { name: 'a style sheet link', file: 'index.html', text: '<link rel="stylesheet" href="https://example.com/a.css">', finding: '<link> loads https://example.com/a.css' },
    { name: 'an image', file: 'index.html', text: "<IMG alt='a > b' SRC='HTTP://example.com/a.png'/>", finding: '<img> loads HTTP://example.com/a.png' },
    { name: 'a frame', file: 'index.html', text: '<iframe src=https://example.com/></iframe>', finding: '<iframe> loads https://example.com/' },
    { name: 'the data of an object', file: 'index.html', text: '<object data="https://example.com/a.svg"></object>', finding: '<object> loads https://example.com/a.svg' },
    { name: 'a url() in a style element', file: 'index.html', text: '<style>body { background: url(https://example.com/a.png) }</style>', finding: 'the style sheet loads https://example.com/a.png' },
    { name: 'a url() in a style sheet', file: 'styles.css', text: '@font-face { src: url("https://example.com/a.woff2") }', finding: 'the style sheet loads https://example.com/a.woff2' },
    { name: 'an @import in a style sheet', file: 'styles.css', text: "@import 'https://example.com/a.css';", finding: 'the style sheet loads https://example.com/a.css' },
    { name: 'an @import without a space, as minifiers write it', file: 'styles.css', text: '@import"https://example.com/a.css";', finding: 'the style sheet loads https://example.com/a.css' },
    { name: 'an inline script that calls gtag', file: 'index.html', text: "<script>gtag('js', new Date());</script>", finding: 'a script holds the analytics marker gtag(' },
    { name: 'googletagmanager in a bundle', file: 'app.js', text: 'load("www.googletagmanager.com")', finding: 'a script holds the analytics marker googletagmanager' },
    { name: 'google-analytics in a bundle', file: 'app.js', text: 'load("www.google-analytics.com")', finding: 'a script holds the analytics marker google-analytics' },
    { name: 'gtag( in a bundle', file: 'app.js', text: 'window.gtag("config")', finding: 'a script holds the analytics marker gtag(' },
  ];

  for (const { name, file, text, finding } of external) {
    test(`finds ${name}`, () => {
      expect(findExternalLoads(file, text)).toEqual([`${file}: ${finding}`]);
    });
  }

  const harmless: { name: string; file: string; text: string }[] = [
    { name: 'a link that a reader follows', file: 'index.html', text: '<a href="https://github.com">GitHub</a>' },
    { name: 'data: and relative addresses', file: 'index.html', text: '<link rel="icon" href="data:image/svg+xml,%3Csvg%3E"><script src="app.js"></script><img src="./a.png">' },
    { name: 'data: and relative addresses in a style sheet', file: 'styles.css', text: '@import "b.css"; @font-face { src: url(data:font/woff2;base64,AAAA) } body { background: url("a.png") }' },
    { name: 'an XML namespace in a bundle', file: 'app.js', text: 'document.createElementNS("http://www.w3.org/2000/svg", "svg")' },
    { name: 'markup inside the text of a script', file: 'index.html', text: '<script>const example = \'<img src="https://example.com/a.png">\';</script>' },
  ];

  for (const { name, file, text } of harmless) {
    test(`ignores ${name}`, () => {
      expect(findExternalLoads(file, text)).toEqual([]);
    });
  }
});
