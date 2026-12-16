// Searches the reports of a live run for the key before they are uploaded (plan 004).
//
// Usage: node scripts/find-key-in-reports.ts <folder>...  with GEMINI_API_KEY in the environment.
// Exit codes: 0 the key is in no file, 1 the key was found, 2 a file could not be read.
//
// A plain search is not enough: Playwright's HTML report keeps its content in a zip, base64-encoded
// inside index.html, and traces are zips too. So every zip is opened and searched, and anything that
// cannot be read fails the search, for example after a Playwright upgrade changes the format.
// The key is never printed: messages name files only.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const EMBEDDED_REPORT = /<template id="playwrightReportBase64">data:application\/zip;base64,([A-Za-z0-9+/=]+)<\/template>/g;

class UnreadableError extends Error {}

interface ZipEntry {
  name: string;
  data: Buffer;
}

/** The entries of a zip file, read through its central directory. Only stored and deflated entries. */
function readZip(zip: Buffer, label: string): ZipEntry[] {
  const endSignature = 0x06054b50;
  // The end record is at least 22 bytes, followed by a comment of at most 65,535.
  let end = -1;
  for (let offset = zip.length - 22; offset >= Math.max(0, zip.length - 22 - 65_535); offset -= 1) {
    if (zip.readUInt32LE(offset) === endSignature) {
      end = offset;
      break;
    }
  }
  if (end === -1) {
    throw new UnreadableError(`${label}: not a zip file`);
  }
  const count = zip.readUInt16LE(end + 10);
  let offset = zip.readUInt32LE(end + 16);
  const entries: ZipEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    if (zip.readUInt32LE(offset) !== 0x02014b50) {
      throw new UnreadableError(`${label}: damaged central directory`);
    }
    const method = zip.readUInt16LE(offset + 10);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localOffset = zip.readUInt32LE(offset + 42);
    const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
    if (compressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new UnreadableError(`${label}: ${name} uses ZIP64, which this search does not read`);
    }
    if (zip.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new UnreadableError(`${label}: damaged entry ${name}`);
    }
    const dataStart = localOffset + 30 + zip.readUInt16LE(localOffset + 26) + zip.readUInt16LE(localOffset + 28);
    const raw = zip.subarray(dataStart, dataStart + compressedSize);
    if (method === 0) {
      entries.push({ name, data: raw });
    } else if (method === 8) {
      entries.push({ name, data: inflateRawSync(raw) });
    } else {
      throw new UnreadableError(`${label}: ${name} uses compression method ${method}, which this search does not read`);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/**
 * The labels of every place in this content that holds the key, opening zips inside zips. A report's
 * own index.html must hold the embedded report; any other index.html, such as the trace viewer's, is
 * searched as it is.
 */
function search(content: Buffer, label: string, key: Buffer, isReportPage = false): string[] {
  const found = content.includes(key) ? [label] : [];
  if (label.endsWith('.zip')) {
    for (const entry of readZip(content, label)) {
      found.push(...search(entry.data, `${label} > ${entry.name}`, key));
    }
  }
  if (isReportPage) {
    const blobs = [...content.toString('utf8').matchAll(EMBEDDED_REPORT)];
    if (blobs.length !== 1) {
      throw new UnreadableError(`${label}: expected one embedded report, found ${blobs.length}`);
    }
    const zip = Buffer.from(blobs[0]?.[1] ?? '', 'base64');
    for (const entry of readZip(zip, `${label} (embedded report)`)) {
      found.push(...search(entry.data, `${label} > ${entry.name}`, key));
    }
  }
  return found;
}

function filesIn(path: string): string[] {
  if (!existsSync(path)) {
    return [];
  }
  if (!statSync(path).isDirectory()) {
    return [path];
  }
  return readdirSync(path).flatMap((name) => filesIn(join(path, name)));
}

function main(): number {
  const key = process.env['GEMINI_API_KEY'] ?? '';
  if (key === '') {
    console.log('No key is set, so there is nothing to search for.');
    return 0;
  }
  const folders = process.argv.slice(2);
  if (folders.length === 0) {
    console.error('Name at least one folder to search.');
    return 2;
  }
  const files = folders.flatMap(filesIn);
  const reportPages = new Set(folders.map((folder) => join(folder, 'index.html')));
  const found: string[] = [];
  try {
    for (const file of files) {
      found.push(...search(readFileSync(file), file, Buffer.from(key, 'utf8'), reportPages.has(file)));
    }
  } catch (error) {
    if (error instanceof UnreadableError || error instanceof RangeError || (error instanceof Error && 'errno' in error)) {
      console.error(`The search could not read every report, so it fails: ${error.message}`);
      return 2;
    }
    throw error;
  }
  if (found.length > 0) {
    console.error(`The key appears in ${found.length} ${found.length === 1 ? 'place' : 'places'}:`);
    for (const place of found) {
      console.error(`  - ${place}`);
    }
    return 1;
  }
  console.log(`The key appears in none of ${files.length} files, embedded reports and zips included.`);
  return 0;
}

process.exitCode = main();
