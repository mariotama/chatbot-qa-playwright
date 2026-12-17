// k6 provides console, but @types/k6 does not declare it, and the browser's types are left out on purpose
// (tsconfig.load.json). Only the methods the script uses.
declare const console: {
  log(...values: unknown[]): void;
  warn(...values: unknown[]): void;
};
